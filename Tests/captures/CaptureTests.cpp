#include <JuceHeader.h>

#include "CaptureLibrary.h"
#include "NamStateCodec.h"

#include <iostream>

namespace
{
int failures = 0;

void check (bool condition, const juce::String& what)
{
    if (! condition)
    {
        ++failures;
        std::cerr << "FAIL " << what << "\n";
    }
}

/** What Gateway 1.1.2 saves when nothing has been loaded into it. */
constexpr const char* gatewayState =
    "FgAAACMjI05ldXJhbEFtcE1vZGVsZXIjIyMFAAAAMS4xLjIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVMAAAAAAAAAUQAAAAAAA"
    "ABRAAAAAAAAAFEAAAAAAAAAAAAAAAAAAAPA/AAAAAAAA8D8AAAAAAADwPwAAAAAAAAAAAAAAAAAAKEAAAAAAAADwPwAAAAAA"
    "AAAAAAAAAA==";

/** What JUCE's VST3 host hands over for a fresh Neural Amp Modeler, from the
    real plugin. */
constexpr const char* hostedNamState =
    "VkMyIVcBAAA8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCI/PiA8VlNUM1BsdWdpblN0YXRlPjxJQ29tcG9uZW50"
    "PjE1Mi5WLi4uLkx4SGkzVFkwSVdYckVUYXYwemFqVUZha0kySGlMaEEuLi4udjN4TXREU00uLi4uLi4uLi4uLi4uLi4uLi4uLi4u"
    "Li4uLi4uLlBFdi4uLi4uLi4uVC5ELi4uLi4uLi5FLkEuLi4uLi4uUEFQLi4uLi4uLi4uLi4uLi4uLi4uLjcrLi4uLi4uLi4uK08u"
    "Li4uLi4uLnYrQy4uLi4uLi4uLi4uLi4uLi4uLmZCUC4uLi4uLi4uditDLi4uLi4uLi4uLi4uLi4uLjwvSUNvbXBvbmVudD48SUVk"
    "aXRDb250cm9sbGVyPjAuPC9JRWRpdENvbnRyb2xsZXI+PC9WU1QzUGx1Z2luU3RhdGU+AA==";

juce::MemoryBlock gatewayChunk()
{
    juce::MemoryOutputStream out;
    juce::Base64::convertFromBase64 (out, gatewayState);
    return out.getMemoryBlock();
}

/** The chunks as JUCE's VST3 host would hand them over. */
juce::String stateOf (std::initializer_list<juce::MemoryBlock> chunks)
{
    juce::XmlElement xml ("VST3PluginState");
    for (const auto& chunk : chunks)
        xml.createNewChildElement ("IComponent")->addTextElement (chunk.toBase64Encoding());

    juce::MemoryBlock binary;
    juce::AudioProcessor::copyXmlToBinary (xml, binary);
    return juce::Base64::toBase64 (binary.getData(), binary.getSize());
}

juce::MemoryBlock chunkIn (const juce::String& state, int index = 0)
{
    juce::MemoryOutputStream bytes;
    juce::Base64::convertFromBase64 (bytes, state);
    const auto xml = juce::AudioProcessor::getXmlFromBinary (bytes.getData(), (int) bytes.getDataSize());

    juce::MemoryBlock block;
    block.fromBase64Encoding (xml->getChildElement (index)->getAllSubText());
    return block;
}

void testStateRewriting()
{
    using namespace NamStateCodec;
    using Result = NamStateCodec::Result;

    const auto fresh = stateOf ({ gatewayChunk() });
    const auto capture = juce::String::fromUTF8 ("D:\\Captures\\F\xc3\xa9nder\\Clean.nam");
    const juce::String cabinet ("D:\\IRs\\4x12.wav");

    const auto empty = read (fresh);
    check (empty && empty->capture.isEmpty() && empty->impulseResponse.isEmpty(), "a fresh Gateway holds no files");

    juce::String withCapture, withBoth, cleared;
    check (rewrite (fresh, capture, {}, withCapture) == Result::ok, "a capture path is written");
    check (rewrite (withCapture, {}, cabinet, withBoth) == Result::ok, "an impulse response path is written");

    const auto both = read (withBoth);
    check (both && both->capture == capture && both->impulseResponse == cabinet, "loading one keeps the other");

    check (rewrite (withBoth, juce::String(), juce::String(), cleared) == Result::ok
               && chunkIn (cleared) == gatewayChunk(),
           "everything but the paths comes back byte for byte");

    juce::String hosted;
    check (rewrite (hostedNamState, capture, {}, hosted) == Result::ok && read (hosted)->capture == capture,
           "a state from the real plugin is rewritten");

    juce::String twice;
    check (rewrite (stateOf ({ gatewayChunk(), gatewayChunk() }), capture, {}, twice) == Result::ok
               && chunkIn (twice, 0) == chunkIn (twice, 1),
           "every element carrying the marker is rewritten");

    juce::String untouched ("untouched");
    const juce::MemoryBlock other ("some other plugin", 17);
    check (rewrite (stateOf ({ other }), capture, {}, untouched) == Result::notNamState, "another plugin is refused");
    check (rewrite ("not base64!", capture, {}, untouched) == Result::notNamState, "a broken state is refused");

    auto cut = gatewayChunk();
    cut.setSize (28);
    check (rewrite (stateOf ({ cut }), capture, {}, untouched) == Result::unsupportedLayout, "a cut-off chunk is refused");

    auto moved = gatewayChunk();
    moved[26] = 127;
    check (rewrite (stateOf ({ moved }), capture, {}, untouched) == Result::unsupportedLayout,
           "a layout that does not match is refused");
    check (untouched == "untouched", "a refused state writes nothing");
}

void testLibrary()
{
    const auto root = juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("PlectrifyCaptureTests");
    root.deleteRecursively();
    const auto folder = root.getChildFile ("Captures");
    folder.getChildFile ("Fender").createDirectory();

    const auto good = folder.getChildFile ("Fender/Clean.nam");
    good.replaceWithText (R"({"architecture":"WaveNet","weights":[]})");
    const auto damaged = folder.getChildFile ("Damaged.NAM");
    damaged.replaceWithText ("{");
    const auto cabinet = folder.getChildFile ("4x12.wav");
    cabinet.replaceWithData ("RIFF0000WAVE", 12);
    folder.getChildFile ("._Clean.nam").replaceWithText ("x");
    folder.getChildFile ("notes.txt").replaceWithText ("x");
    root.getChildFile ("outside.nam").replaceWithText ("x");
    {
        juce::FileOutputStream recording (folder.getChildFile ("Recording.wav"));
        recording.writeRepeatedByte (0, (size_t) CaptureLibrary::maxImpulseResponseBytes + 1);
    }

    CaptureLibrary library (root.getChildFile ("capture_folders.json"));
    check (library.addFolder (folder) && ! library.addFolder (folder), "a folder is added once");
    check (! library.addFolder (root.getChildFile ("missing")), "a missing folder is not added");
    check (CaptureLibrary (root.getChildFile ("capture_folders.json")).getFolders()
               == juce::StringArray { folder.getFullPathName() },
           "the list is kept");

    auto files = CaptureLibrary::scan (folder, false).files;
    files.sort (false);
    check (files == juce::StringArray { "4x12.wav", "Damaged.NAM", "Fender/Clean.nam" },
           "a scan finds captures and impulse responses alone: " + files.joinIntoString (", "));
    check (CaptureLibrary::scan (folder, true).files.isEmpty(), "a cancelled scan stops");

    const auto path = folder.getFullPathName();
    check (library.resolve (path, "Fender/Clean.nam") == good, "a listed file resolves");
    check (library.resolve (path, "../outside.nam") == juce::File(), "a path out of the folder does not");
    check (library.resolve (root.getFullPathName(), "outside.nam") == juce::File(), "nor does an unlisted folder");

    check (CaptureLibrary::problemWith (good).isEmpty() && CaptureLibrary::problemWith (cabinet).isEmpty(),
           "good files have no problem");
    check (CaptureLibrary::problemWith (damaged).isNotEmpty(), "a damaged capture is reported");
    check (CaptureLibrary::problemWith (folder.getChildFile ("gone.nam")).isNotEmpty(), "so is a missing file");

    check (library.removeFolder (path) && library.getFolders().isEmpty() && good.existsAsFile(),
           "removing a folder leaves its files");
    root.deleteRecursively();
}
}

int main()
{
    testStateRewriting();
    testLibrary();
    if (failures == 0)
        std::cout << "Capture tests passed\n";
    return failures == 0 ? 0 : 1;
}
