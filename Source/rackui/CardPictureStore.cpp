#include "CardPictureStore.h"

#include "PluginThumbnailStore.h"

#include <algorithm>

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

std::optional<CardPictureStore::Ids> CardPictureStore::idsIn (const juce::File& document)
{
    juce::FileInputStream stream (document);
    juce::MemoryBlock bytes;
    if (stream.failedToOpen() || stream.readIntoMemoryBlock (bytes) != (size_t) stream.getTotalLength())
        return std::nullopt;

    constexpr size_t idLength = 32;
    const auto* text = static_cast<const char*> (bytes.getData());
    Ids ids;
    size_t run = 0;
    for (size_t i = 0; i <= bytes.getSize(); ++i)
    {
        const char c = i < bytes.getSize() ? text[i] : '\0';
        if ((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))
        {
            ++run;
            continue;
        }
        if (run == idLength)
            ids.insert (juce::String (text + i - idLength, idLength));
        run = 0;
    }
    return ids;
}

std::optional<std::vector<juce::File>> CardPictureStore::findUnused (const juce::File& dataRoot, Ids inUse)
{
    // Pictures before documents: one saved while the documents are being read
    // is then not in the list at all. One taken a moment ago is left out too,
    // because the page may not have put it on its card yet.
    const auto settled = juce::Time::getCurrentTime() - juce::RelativeTime::seconds (2.0);
    std::vector<juce::File> pictures;
    for (const auto& file : dataRoot.getChildFile (folderName).findChildFiles (juce::File::findFiles, false, "*.jpg"))
        if (isServedName (file.getFileName()) && file.getLastModificationTime() < settled)
            pictures.push_back (file);

    if (pictures.empty())
        return pictures;

    for (const auto& folder : { dataRoot, dataRoot.getChildFile ("rigs"), dataRoot.getChildFile ("patches") })
        for (const auto& document : folder.findChildFiles (juce::File::findFiles, false, "*.json;*.rig;*.patch"))
        {
            if (auto ids = idsIn (document))
                inUse.merge (*ids);
            else if (document.existsAsFile())
                return std::nullopt;
        }

    pictures.erase (std::remove_if (pictures.begin(), pictures.end(),
                                    [&inUse] (const juce::File& file)
                                    { return inUse.count (file.getFileNameWithoutExtension()) > 0; }),
                    pictures.end());
    return pictures;
}
