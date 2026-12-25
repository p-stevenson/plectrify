#pragma once

#include <JuceHeader.h>

#include <atomic>
#include <optional>

/**
    The user's folders of amp captures (.nam) and cabinet impulse responses
    (.wav), and what is in them. The files stay where they are: only the list
    of folders is kept, in `capture_folders.json` under the data root.

    Not thread-safe, apart from the static functions.
*/
class CaptureLibrary
{
public:
    enum class Kind { capture, impulseResponse };

    struct Contents
    {
        juce::StringArray files; ///< relative to the folder, with '/' on every OS
        bool truncated = false;  ///< the folder holds more than `maxFiles`
    };

    static constexpr int maxFiles = 20000;

    /** A longer .wav is a recording, not an impulse response. */
    static constexpr juce::int64 maxImpulseResponseBytes = 5 * 1024 * 1024;

    explicit CaptureLibrary (juce::File listFile) : file (std::move (listFile)) {}

    juce::StringArray getFolders() const;
    bool addFolder (const juce::File& folder);
    bool removeFolder (const juce::String& path);

    /** The file at `relativePath` in one of the user's folders. Empty when the
        folder is not on the list or the path leads out of it. */
    juce::File resolve (const juce::String& folder, const juce::String& relativePath) const;

    static std::optional<Kind> kindOf (const juce::File& file);

    /** Slow. Ends early, with what it has, once `cancelled` is set. */
    static Contents scan (const juce::File& folder, const std::atomic<bool>& cancelled);

    /** Why `file` cannot be loaded, or empty when it looks right. */
    static juce::String problemWith (const juce::File& file);

private:
    void save (const juce::StringArray& folders) const;

    juce::File file;
};
