#pragma once

#include <JuceHeader.h>

/**
    Draws the main Plectrify window's borderless chrome. The class is owned by the
    main window and is only used on the message thread, like the JUCE components
    whose title bar and window controls it creates.

    That chrome is Windows-only: macOS uses its native title bar, so nothing
    below is called there except getWindowBackgroundColour(), which still paints
    the frame behind the web view.

    The chrome follows the web UI's theme. The UI pushes `setWindowTheme` over
    the bridge whenever the user changes it, and the window forwards it to
    setTheme(). The dark and light defaults mirror the CSS tokens in
    ui/src/app.css; any other palette sends its own colours.
*/
class WindowLookAndFeel final : public juce::LookAndFeel_V4
{
public:
    /** The page's theme, as the chrome needs it: ARGB, dark by default. */
    struct Theme
    {
        juce::uint32 space   = 0xff090a0d; // --color-space
        juce::uint32 surface = 0xff111418; // --color-chrome-solid
        juce::uint32 danger  = 0xffff3b5c; // --color-danger
        juce::uint32 muted   = 0xffa5abb5; // --color-muted
        juce::uint32 ink     = 0xffffffff; // --color-ink
        float inkK = 1.0f;                 // --ink-k: light veils need more ink to read

        bool operator== (const Theme& other) const noexcept
        {
            return space == other.space && surface == other.surface && danger == other.danger
                && muted == other.muted && ink == other.ink;
        }
        bool operator!= (const Theme& other) const noexcept { return ! operator== (other); }

        /** Reads `theme` and `windowColors`, which settings.json and a
            `setWindowTheme` payload both carry. */
        static Theme fromSettings (const juce::var& settings);

        /** The theme the page will paint, read from its settings.json before
            the page has loaded, so the first frame of chrome is already right. */
        static Theme fromSettingsFile (const juce::File& settingsFile);
    };

    WindowLookAndFeel() = default;

    /** Paints the chrome in the given theme. Message thread only; the caller
        repaints the window afterwards. */
    void setTheme (Theme newTheme) noexcept { theme = newTheme; }

    Theme getTheme() const noexcept { return theme; }

    /** The window's own background colour for the current palette, so the frame
        behind the web view matches the title bar. */
    juce::Colour getWindowBackgroundColour() const;

    void drawDocumentWindowTitleBar (juce::DocumentWindow& window,
                                     juce::Graphics& graphics,
                                     int width,
                                     int height,
                                     int titleSpaceX,
                                     int titleSpaceWidth,
                                     const juce::Image* icon,
                                     bool drawTitleTextOnLeft) override;

    juce::Button* createDocumentWindowButton (int buttonType) override;

    void positionDocumentWindowButtons (juce::DocumentWindow& window,
                                        int titleBarX,
                                        int titleBarY,
                                        int titleBarWidth,
                                        int titleBarHeight,
                                        juce::Button* minimiseButton,
                                        juce::Button* maximiseButton,
                                        juce::Button* closeButton,
                                        bool positionTitleBarButtonsOnLeft) override;

    void drawResizableWindowBorder (juce::Graphics& graphics,
                                    int width,
                                    int height,
                                    const juce::BorderSize<int>& border,
                                    juce::ResizableWindow& window) override;

private:
    Theme theme;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (WindowLookAndFeel)
};
