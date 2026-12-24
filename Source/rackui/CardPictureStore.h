#pragma once

#include <JuceHeader.h>

#include <optional>

/**
    Pictures that belong to one module card rather than to its plugin.

    One directory, `card-pictures/` under the per-user data root, holding
    `<id>.jpg` per picture. Rigs, patches and DAW sessions name a picture by its
    id, and several of them may share one, so a capture always writes a new file
    and nothing here deletes an old one.

    Message thread only.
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

private:
    juce::File directory;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (CardPictureStore)
};
