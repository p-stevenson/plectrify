#pragma once

#include <JuceHeader.h>

#include <optional>
#include <set>
#include <vector>

/**
    Pictures that belong to one module card rather than to its plugin.

    One directory, `card-pictures/` under the per-user data root, holding
    `<id>.jpg` per picture. Rigs, patches and DAW sessions name a picture by its
    id, and several of them may share one, so a capture always writes a new file
    and an old one goes only when no document names it (`findUnused`).

    Message thread only, except the static functions.
*/
class CardPictureStore
{
public:
    explicit CardPictureStore (juce::File directory);

    struct Entry
    {
        juce::String id;
        int width = 0, height = 0;
    };

    /** Scales `picture` like a plugin thumbnail and stores it under a new id. */
    std::optional<Entry> store (const juce::Image& picture);

    /** Where the web view serves these files (`provideUiResource`). */
    static constexpr const char* servedPrefix = "card-pictures/";

    /** `<32 lower-case hex digits>.jpg`, and nothing else. */
    static bool isServedName (const juce::String& fileName);

    using Ids = std::set<juce::String>;

    /** Every run of exactly 32 lower-case hex digits in a document's bytes.
        Matching the shape instead of parsing means a field this build does not
        know still keeps its picture. Nothing when the file cannot be read. */
    static std::optional<Ids> idsIn (const juce::File& document);

    /** The stored pictures that neither `inUse` nor any rig, patch or session
        under `dataRoot` names. Nothing when a document cannot be read, since
        its pictures would look unused. Pictures inside DAW projects cannot be
        seen from here. Reads every rig, so call it off the message thread. */
    static std::optional<std::vector<juce::File>> findUnused (const juce::File& dataRoot, Ids inUse);

    /** The folder under the data root. */
    static constexpr const char* folderName = "card-pictures";

private:
    juce::File directory;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (CardPictureStore)
};
