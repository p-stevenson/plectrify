#pragma once

#include <JuceHeader.h>

#include <optional>

/**
    Reads and rewrites the two file paths in the saved state of Neural Amp
    Modeler and the plugins built from it, such as Gateway.

    These plugins save the absolute path of the capture and of the cabinet
    impulse response, not their contents, and load both files again from the
    state. Taking a module's live state, changing a path and applying it back
    is therefore how a file is loaded, with the plugin's other settings kept.

    The chunk is a run of length-prefixed strings (little-endian int32, then
    UTF-8): the marker, the plugin's version, the capture path, the impulse
    response path. The parameters follow. This is the plugin's own format, not
    a published one, so a chunk that does not match is refused and never
    written.
*/
namespace NamStateCodec
{
struct Paths
{
    juce::String capture;
    juce::String impulseResponse;
};

enum class Result
{
    ok,
    notNamState,        ///< a different plugin's state
    unsupportedLayout,  ///< the marker is there, but not the strings expected after it
};

/** `base64State` is a module's state as PlectrifyEngine captures it. */
std::optional<Paths> read (const juce::String& base64State);

/** Puts `rewritten` in place only on `ok`. A nullopt path is left as it is. */
Result rewrite (const juce::String& base64State,
                std::optional<juce::String> capture,
                std::optional<juce::String> impulseResponse,
                juce::String& rewritten);
}
