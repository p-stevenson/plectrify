#pragma once

#include <JuceHeader.h>

#include <array>
#include <atomic>
#include <cmath>
#include <cstring>
#include <limits>

/**
    Peak, RMS, 3-second average and short-term loudness at one point in the
    chain, and whether the signal there is mono or stereo. The calculations come
    from the Gain Stage Meter plugin.

    LUFS follows ITU-R BS.1770: K-weighted, summed over both channels, averaged
    over 3 seconds. Both channels always count, even when they are identical, so
    a reading does not jump by 3 LU when an effect turns a mono signal stereo.

    `process` runs on the audio thread, `read` on the message thread. Only
    atomics cross between them.
*/
class LevelMeter
{
public:
    static constexpr float silenceDb = -100.0f;

    struct Reading
    {
        std::array<float, 2> peakDb { silenceDb, silenceDb };    ///< highest since the last read
        std::array<float, 2> rmsDb { silenceDb, silenceDb };     ///< about 300 ms
        std::array<float, 2> averageDb { silenceDb, silenceDb }; ///< RMS over 3 s
        float lufs = silenceDb;
        bool stereo = false;
    };

    void prepare (double newSampleRate) noexcept
    {
        sampleRate = newSampleRate > 0.0 ? newSampleRate : 44100.0;
        setupKWeighting();
        chunkLength = juce::jmax (1, juce::roundToInt (sampleRate * 0.1));
        chunkSamples = chunkIndex = chunksFilled = 0;
        differentChunks = matchingChunks = 0;
        weightedSum = differenceSum = 0.0;
        for (auto& channel : channels)
        {
            channel.chunkSum = channel.fastMeanSquare = 0.0;
            channel.peak.store (0.0f);
            channel.rms.store (0.0f);
            channel.average.store (0.0f);
        }
        lufs.store (silenceDb);
        stereo.store (false);
    }

    /** Audio thread. A mono buffer counts as the same signal on both channels.
        Returns the block's highest peak. */
    float process (const juce::AudioBuffer<float>& buffer, int numSamples) noexcept
    {
        if (numSamples <= 0 || buffer.getNumChannels() == 0)
            return 0.0f;

        juce::ScopedNoDenormals noDenormals;
        const float* left = buffer.getReadPointer (0);
        const float* right = buffer.getReadPointer (juce::jmin (1, buffer.getNumChannels() - 1));
        float blockPeak[2] = {};
        double blockSum[2] = {};

        for (int start = 0; start < numSamples;)
        {
            const int count = juce::jmin (numSamples - start, chunkLength - chunkSamples);
            const float* input[2] = { left + start, right + start };
            // Matching channels are measured once: every module on a mono
            // signal costs half as much.
            const bool matching = std::memcmp (input[0], input[1], (size_t) count * sizeof (float)) == 0;

            Sums sums[2];
            sums[0] = measure (channels[0], input[0], count);
            if (matching)
            {
                sums[1] = sums[0];
                channels[1].shelf = channels[0].shelf;
                channels[1].highPass = channels[0].highPass;
            }
            else
            {
                sums[1] = measure (channels[1], input[1], count);
                differenceSum += squaredDifference (input[0], input[1], count);
            }

            for (size_t ch = 0; ch < 2; ++ch)
            {
                blockPeak[ch] = juce::jmax (blockPeak[ch], sums[ch].peak);
                blockSum[ch] += sums[ch].square;
                channels[ch].chunkSum += sums[ch].square;
                weightedSum += sums[ch].weighted;
            }

            start += count;
            chunkSamples += count;
            if (chunkSamples >= chunkLength)
                finishChunk();
        }

        const double keep = std::exp (-numSamples / (sampleRate * 0.3));
        for (size_t ch = 0; ch < 2; ++ch)
        {
            auto& channel = channels[ch];
            channel.fastMeanSquare = keep * channel.fastMeanSquare + (1.0 - keep) * blockSum[ch] / numSamples;
            channel.rms.store ((float) std::sqrt (channel.fastMeanSquare), std::memory_order_relaxed);
            auto held = channel.peak.load (std::memory_order_relaxed);
            while (blockPeak[ch] > held
                   && ! channel.peak.compare_exchange_weak (held, blockPeak[ch], std::memory_order_relaxed)) {}
        }
        blocksProcessed.fetch_add (1, std::memory_order_relaxed);
        return juce::jmax (blockPeak[0], blockPeak[1]);
    }

    /** Message thread, at the status rate. Reads as silence once audio has
        stopped arriving, so a suspended rig does not freeze the meters. */
    Reading read() noexcept
    {
        const auto blocks = blocksProcessed.load (std::memory_order_relaxed);
        readsWithoutAudio = blocks == lastReadBlocks ? readsWithoutAudio + 1 : 0;
        lastReadBlocks = blocks;

        Reading reading;
        reading.stereo = stereo.load (std::memory_order_relaxed);
        const bool stopped = readsWithoutAudio >= readsUntilSilent;
        for (size_t ch = 0; ch < 2; ++ch)
        {
            const auto peak = channels[ch].peak.exchange (0.0f, std::memory_order_relaxed);
            if (stopped)
                continue;
            reading.peakDb[ch] = toDb (peak);
            reading.rmsDb[ch] = toDb (channels[ch].rms.load (std::memory_order_relaxed));
            reading.averageDb[ch] = toDb (channels[ch].average.load (std::memory_order_relaxed));
        }
        if (! stopped)
            reading.lufs = lufs.load (std::memory_order_relaxed);
        return reading;
    }

    static constexpr int readsUntilSilent = 8; // about half a second at 15 Hz

private:
    struct Biquad
    {
        double b0 = 1.0, b1 = 0.0, b2 = 0.0, a1 = 0.0, a2 = 0.0, z1 = 0.0, z2 = 0.0;

        double process (double x) noexcept
        {
            const double y = b0 * x + z1;
            z1 = b1 * x - a1 * y + z2;
            z2 = b2 * x - a2 * y;
            return y;
        }
    };

    static constexpr int windowChunks = 30; // 30 x 100 ms

    struct Channel
    {
        std::atomic<float> peak { 0.0f }, rms { 0.0f }, average { 0.0f }; // linear
        Biquad shelf, highPass;
        double fastMeanSquare = 0.0, chunkSum = 0.0;
        std::array<double, windowChunks> meanSquares {};
    };

    struct Sums
    {
        double square = 0.0, weighted = 0.0;
        float peak = 0.0f;
    };

    /** One bad sample would otherwise stay in the filters for good. The brackets
        keep the Windows headers' max macro out. */
    static float finite (float x) noexcept
    {
        return std::abs (x) <= (std::numeric_limits<float>::max)() ? x : 0.0f;
    }

    static Sums measure (Channel& channel, const float* input, int count) noexcept
    {
        Sums sums;
        for (int i = 0; i < count; ++i)
        {
            const float x = finite (input[i]);
            const float magnitude = std::abs (x);
            if (magnitude > sums.peak)
                sums.peak = magnitude;
            sums.square += (double) x * x;
            const double weighted = channel.highPass.process (channel.shelf.process (x));
            sums.weighted += weighted * weighted;
        }
        return sums;
    }

    static double squaredDifference (const float* left, const float* right, int count) noexcept
    {
        double sum = 0.0;
        for (int i = 0; i < count; ++i)
        {
            const double difference = (double) finite (left[i]) - finite (right[i]);
            sum += difference * difference;
        }
        return sum;
    }

    static float toDb (float gain) noexcept { return juce::Decibels::gainToDecibels (gain, silenceDb); }

    /** The BS.1770 filters (a high shelf, then a high-pass) at any sample rate. */
    void setupKWeighting() noexcept
    {
        Biquad shelf, highPass;
        const double pi = juce::MathConstants<double>::pi;
        {
            const double q = 0.7071752369554196;
            const double k = std::tan (pi * 1681.974450955533 / sampleRate);
            const double vh = std::pow (10.0, 3.999843853973347 / 20.0);
            const double vb = std::pow (vh, 0.4996667741545416);
            const double a0 = 1.0 + k / q + k * k;
            shelf.b0 = (vh + vb * k / q + k * k) / a0;
            shelf.b1 = 2.0 * (k * k - vh) / a0;
            shelf.b2 = (vh - vb * k / q + k * k) / a0;
            shelf.a1 = 2.0 * (k * k - 1.0) / a0;
            shelf.a2 = (1.0 - k / q + k * k) / a0;
        }
        {
            const double q = 0.5003270373238773;
            const double k = std::tan (pi * 38.13547087602444 / sampleRate);
            const double a0 = 1.0 + k / q + k * k;
            highPass.b1 = -2.0;
            highPass.b2 = 1.0;
            highPass.a1 = 2.0 * (k * k - 1.0) / a0;
            highPass.a2 = (1.0 - k / q + k * k) / a0;
        }
        for (auto& channel : channels)
        {
            channel.shelf = shelf;
            channel.highPass = highPass;
        }
    }

    void finishChunk() noexcept
    {
        const auto index = (size_t) chunkIndex;
        const double energy = (channels[0].chunkSum + channels[1].chunkSum) / chunkSamples;
        updateStereo (energy, differenceSum / chunkSamples);

        weightedMeanSquares[index] = weightedSum / chunkSamples;
        for (auto& channel : channels)
        {
            channel.meanSquares[index] = channel.chunkSum / chunkSamples;
            channel.chunkSum = 0.0;
        }
        weightedSum = differenceSum = 0.0;
        chunkSamples = 0;
        chunkIndex = (chunkIndex + 1) % windowChunks;
        chunksFilled = juce::jmin (chunksFilled + 1, windowChunks);

        for (auto& channel : channels)
            channel.average.store ((float) std::sqrt (meanOf (channel.meanSquares)), std::memory_order_relaxed);
        const double loudness = meanOf (weightedMeanSquares);
        lufs.store (loudness > 1.0e-10 ? (float) (-0.691 + 10.0 * std::log10 (loudness)) : silenceDb,
                    std::memory_order_relaxed);
    }

    double meanOf (const std::array<double, windowChunks>& values) const noexcept
    {
        double sum = 0.0;
        for (int i = 0; i < chunksFilled; ++i)
            sum += values[(size_t) i];
        return sum / chunksFilled;
    }

    /** Switches after half a second of agreement and keeps its state through
        silence, so the display does not flicker. */
    void updateStereo (double energy, double difference) noexcept
    {
        if (energy < 1.0e-7) // -70 dB
            return;
        const bool differs = difference > energy * 1.0e-5; // -50 dB relative
        differentChunks = differs ? differentChunks + 1 : 0;
        matchingChunks = differs ? 0 : matchingChunks + 1;
        if (differentChunks >= 5)
            stereo.store (true, std::memory_order_relaxed);
        else if (matchingChunks >= 5)
            stereo.store (false, std::memory_order_relaxed);
    }

    std::array<Channel, 2> channels;
    std::atomic<float> lufs { silenceDb };
    std::atomic<bool> stereo { false };
    std::atomic<juce::uint32> blocksProcessed { 0 };

    // Audio thread only.
    std::array<double, windowChunks> weightedMeanSquares {};
    double sampleRate = 44100.0, weightedSum = 0.0, differenceSum = 0.0;
    int chunkLength = 4410, chunkSamples = 0, chunkIndex = 0, chunksFilled = 0;
    int differentChunks = 0, matchingChunks = 0;

    // Message thread only.
    juce::uint32 lastReadBlocks = 0;
    int readsWithoutAudio = 0;
};
