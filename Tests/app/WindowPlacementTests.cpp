#include <JuceHeader.h>

#include "WindowPlacement.h"

#include <iostream>

// Where the main window reopens. The interesting cases are about a display that
// is no longer there, which cannot be tested by opening a window.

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

void testPlace()
{
    using namespace plectrify::WindowPlacement;

    const juce::Rectangle<int> primary { 0, 0, 1920, 1080 };
    const juce::Rectangle<int> secondary { 1920, 0, 1920, 1080 };
    const juce::Rectangle<int> fallback { 400, 200, 1100, 820 };

    const auto saved = [] (int x, int y, int w, int h)
    { return Bounds { x, y, w, h, false }; };

    const auto displays = [] (std::initializer_list<juce::Rectangle<int>> areas)
    {
        juce::Array<juce::Rectangle<int>> array;

        for (const auto& area : areas)
            array.add (area);

        return array;
    };

    check (place ({}, displays ({ primary }), fallback) == fallback,
           "nothing saved yet opens at the default placement");

    check (place (saved (100, 100, 900, 700), {}, fallback) == fallback,
           "no displays reported at all falls back rather than guessing");

    check (place (saved (7, 30, 128, 128), displays ({ primary }), fallback) == fallback,
           "a stub size is not a window anyone sat in front of — this is the artefact a "
           "teardown resize used to write, and it must not be restorable");

    check (place (saved (100, 100, 900, 700), displays ({ primary }), fallback)
               == juce::Rectangle<int> { 100, 100, 900, 700 },
           "a window still on its display comes back exactly where it was");

    check (place (saved (2000, 100, 900, 700), displays ({ primary, secondary }), fallback)
               == juce::Rectangle<int> { 2000, 100, 900, 700 },
           "the second monitor is remembered as such, not folded onto the first");

    check (place (saved (2000, 100, 900, 700), displays ({ primary }), fallback) == fallback,
           "the monitor it was left on has been unplugged — centre it instead of "
           "opening off the edge of the desktop");

    check (place (saved (1700, 100, 600, 500), displays ({ primary, secondary }), fallback)
               == juce::Rectangle<int> { 1700, 100, 600, 500 },
           "a window deliberately straddling two monitors is left alone");

    const juce::Rectangle<int> laptop { 0, 0, 1280, 800 };
    const auto shrunk = place (saved (0, 0, 1900, 1000), displays ({ laptop }), fallback);
    check (shrunk.getWidth() <= laptop.getWidth() && shrunk.getHeight() <= laptop.getHeight(),
           "a window saved on a 4K screen must not come back bigger than the laptop it "
           "is reopened on");

    const auto restored = place (Bounds { 10, 20, 900, 700, true }, displays ({ primary }), fallback);
    check (restored == juce::Rectangle<int> { 10, 20, 900, 700 },
           "the maximised flag travels separately: the rectangle stored is the size to "
           "come back down to");
}
} // namespace

int main()
{
    testPlace();

    if (failures != 0)
        return 1;

    std::cout << "WindowPlacement: all cases passed\n";
    return 0;
}
