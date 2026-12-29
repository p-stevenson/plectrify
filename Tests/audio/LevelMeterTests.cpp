#include <JuceHeader.h>

#include "LevelMeter.h"

#include <cmath>
#include <functional>
#include <iostream>
#include <limits>

/*
    Headless coverage for the IN and OUT meters against synthetic signals. The
    loudness figures are the ones ITU-R BS.1770 defines: a 997 Hz sine at full
    scale on one channel reads -3.01 LUFS.
*/

namespace
{
    int failures = 0;

    void expect (bool condition, const char* what)
    {
        if (! condition)
        {
            ++failures;
            std::cerr << "FAIL " << what << "\n";
        }
    }

    void expectNear (float actual, float expected, float tolerance, const char* what)
    {
        if (! (std::abs (actual - expected) <= tolerance))
        {
            ++failures;
            std::cerr << "FAIL " << what << ": " << actual << ", expected " << expected << "\n";
        }
    }

    struct Rig
    {
        explicit Rig (double sampleRate = 48000.0) : rate (sampleRate) { meter.prepare (rate); }

        /** A 997 Hz sine with a peak level per channel. */
        void play (double seconds, float leftGain, float rightGain)
        {
            feed (seconds, [&] (double t, int channel)
            {
                return (channel == 0 ? leftGain : rightGain)
                       * (float) std::sin (2.0 * juce::MathConstants<double>::pi * 997.0 * t);
            });
        }

        void feed (double seconds, const std::function<float (double, int)>& signal)
        {
            constexpr int blockSize = 256;
            juce::AudioBuffer<float> buffer (2, blockSize);
            for (int blocks = juce::roundToInt (seconds * rate / blockSize); --blocks >= 0;)
            {
                for (int i = 0; i < blockSize; ++i, ++position)
                    for (int ch = 0; ch < 2; ++ch)
                        buffer.setSample (ch, i, signal (position / rate, ch));
                meter.process (buffer, blockSize);
            }
        }

        LevelMeter meter;
        double rate;
        juce::int64 position = 0;
    };

    void testLevels()
    {
        for (const double rate : { 44100.0, 48000.0, 96000.0 })
        {
            Rig rig (rate);
            rig.play (4.0, 1.0f, 0.0f);
            const auto one = rig.meter.read();
            expectNear (one.peakDb[0], 0.0f, 0.05f, "peak of a full-scale sine");
            expectNear (one.rmsDb[0], -3.01f, 0.1f, "RMS of a full-scale sine");
            expectNear (one.averageDb[0], -3.01f, 0.05f, "3 s average of a full-scale sine");
            expectNear (one.averageDb[1], LevelMeter::silenceDb, 0.0f, "the silent channel reads silence");
            expectNear (one.lufs, -3.01f, 0.1f, "loudness of a sine on one channel");
        }

        Rig rig;
        rig.play (4.0, 0.1f, 0.1f);
        expectNear (rig.meter.read().lufs, -20.0f, 0.1f, "both channels count towards loudness");
    }

    void testAverageWindowIsThreeSeconds()
    {
        Rig rig;
        rig.play (4.0, 1.0f, 1.0f);
        rig.play (1.55, 0.0f, 0.0f); // past the end of the 15th 100 ms step
        expectNear (rig.meter.read().averageDb[0], -6.02f, 0.2f, "half the window silent is 3 dB down");
        rig.play (1.7, 0.0f, 0.0f);
        const auto reading = rig.meter.read();
        expectNear (reading.averageDb[0], LevelMeter::silenceDb, 0.0f, "the average forgets after 3 s");
        expect (reading.lufs < -60.0f, "loudness forgets after 3 s");
    }

    void testStereoDetection()
    {
        Rig rig;
        rig.play (1.0, 0.5f, 0.5f);
        expect (! rig.meter.read().stereo, "matching channels are mono");
        rig.play (0.3, 0.5f, 0.2f);
        expect (! rig.meter.read().stereo, "a brief difference does not switch the display");
        rig.play (0.7, 0.5f, 0.2f);
        expect (rig.meter.read().stereo, "a lasting difference is stereo");
        rig.play (2.0, 0.0f, 0.0f);
        expect (rig.meter.read().stereo, "silence keeps the last state");
        rig.play (1.0, 0.5f, 0.5f);
        expect (! rig.meter.read().stereo, "matching channels switch back to mono");
    }

    void testReadingResetsThePeak()
    {
        Rig rig;
        rig.play (0.5, 1.0f, 1.0f);
        rig.meter.read();
        rig.play (0.1, 0.1f, 0.1f);
        expectNear (rig.meter.read().peakDb[0], -20.0f, 0.1f, "each read reports its own peak");
    }

    void testSwitchingBetweenMonoAndStereoKeepsTheLevels()
    {
        Rig rig;
        rig.play (4.0, 0.5f, 0.25f);
        rig.play (4.0, 0.5f, 0.5f);
        const auto mono = rig.meter.read();
        expectNear (mono.averageDb[1], -9.03f, 0.05f, "the right channel follows the left once they match");
        rig.play (4.0, 0.5f, 0.25f);
        const auto stereo = rig.meter.read();
        expectNear (stereo.averageDb[0], -9.03f, 0.05f, "the left channel is unchanged by the split");
        expectNear (stereo.averageDb[1], -15.05f, 0.05f, "the right channel is measured on its own again");
        expectNear (stereo.lufs, -8.06f, 0.1f, "loudness counts both channels");
    }

    void testStoppedAudioReadsAsSilence()
    {
        Rig rig;
        rig.play (4.0, 0.5f, 0.5f);
        rig.meter.read();
        rig.meter.read();
        expect (rig.meter.read().averageDb[0] > -20.0f, "a short gap between blocks is not a stop");
        LevelMeter::Reading reading;
        for (int i = 0; i < LevelMeter::readsUntilSilent; ++i)
            reading = rig.meter.read();
        expectNear (reading.averageDb[0], LevelMeter::silenceDb, 0.0f, "a stopped rig has no average");
        expectNear (reading.lufs, LevelMeter::silenceDb, 0.0f, "a stopped rig has no loudness");
    }

    void testBadSamplesDoNotStick()
    {
        Rig rig;
        rig.feed (0.1, [] (double, int) { return std::numeric_limits<float>::quiet_NaN(); });
        rig.play (4.0, 1.0f, 0.0f);
        expectNear (rig.meter.read().lufs, -3.01f, 0.1f, "loudness recovers from invalid samples");
    }
}

int main()
{
    testLevels();
    testAverageWindowIsThreeSeconds();
    testStereoDetection();
    testReadingResetsThePeak();
    testSwitchingBetweenMonoAndStereoKeepsTheLevels();
    testStoppedAudioReadsAsSilence();
    testBadSamplesDoNotStick();

    if (failures > 0)
    {
        std::cerr << failures << " failure(s)\n";
        return 1;
    }
    std::cout << "LevelMeter tests passed\n";
    return 0;
}
