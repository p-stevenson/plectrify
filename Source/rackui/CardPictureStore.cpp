#include "CardPictureStore.h"

#include "PluginThumbnailStore.h"

CardPictureStore::CardPictureStore (juce::File dir) : directory (std::move (dir)) {}

std::optional<CardPictureStore::Entry> CardPictureStore::store (const juce::Image& picture)
{
    if (! picture.isValid() || ! directory.createDirectory())
        return std::nullopt;

    const auto id = juce::Uuid().toString();
    const auto written = PluginThumbnailStore::writePicture (picture, directory.getChildFile (id + ".jpg"));
    if (! written.isValid())
        return std::nullopt;

    return Entry { id, written.getWidth(), written.getHeight() };
}

bool CardPictureStore::isServedName (const juce::String& fileName)
{
    return fileName.length() == 36 && fileName.endsWith (".jpg")
           && fileName.dropLastCharacters (4).containsOnly ("0123456789abcdef");
}
