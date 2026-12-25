#include "CaptureLibrary.h"

juce::StringArray CaptureLibrary::getFolders() const
{
    // Read each time: every Plectrify on the machine shares the file.
    juce::StringArray folders;
    const auto parsed = juce::JSON::parse (file);
    if (const auto* list = parsed.getArray())
        for (const auto& entry : *list)
            if (entry.isString() && juce::File::isAbsolutePath (entry.toString()))
                folders.addIfNotAlreadyThere (entry.toString());
    return folders;
}

void CaptureLibrary::save (const juce::StringArray& folders) const
{
    juce::Array<juce::var> list;
    for (const auto& folder : folders)
        list.add (folder);

    file.getParentDirectory().createDirectory();
    file.replaceWithText (juce::JSON::toString (juce::var (list)));
}

bool CaptureLibrary::addFolder (const juce::File& folder)
{
    auto folders = getFolders();
    if (! folder.isDirectory() || ! folders.addIfNotAlreadyThere (folder.getFullPathName()))
        return false;

    save (folders);
    return true;
}

bool CaptureLibrary::removeFolder (const juce::String& path)
{
    auto folders = getFolders();
    if (! folders.contains (path))
        return false;

    folders.removeString (path);
    save (folders);
    return true;
}

juce::File CaptureLibrary::resolve (const juce::String& folder, const juce::String& relativePath) const
{
    if (! getFolders().contains (folder))
        return {};

    const juce::File root (folder);
    const auto resolved = root.getChildFile (relativePath);
    return resolved.isAChildOf (root) ? resolved : juce::File();
}

std::optional<CaptureLibrary::Kind> CaptureLibrary::kindOf (const juce::File& file)
{
    if (file.hasFileExtension ("nam"))
        return Kind::capture;
    if (file.hasFileExtension ("wav"))
        return Kind::impulseResponse;
    return {};
}

CaptureLibrary::Contents CaptureLibrary::scan (const juce::File& folder, const std::atomic<bool>& cancelled)
{
    Contents contents;

    for (const auto& entry : juce::RangedDirectoryIterator (folder, true, "*", juce::File::findFiles,
                                                           juce::File::FollowSymlinks::noCycles))
    {
        if (cancelled)
            break;

        const auto found = entry.getFile();
        const auto kind = kindOf (found);
        // macOS leaves "._name" companions beside files on shared drives.
        if (! kind || found.getFileName().startsWith ("._"))
            continue;
        if (kind == Kind::impulseResponse && entry.getFileSize() > maxImpulseResponseBytes)
            continue;

        if (contents.files.size() == maxFiles)
        {
            contents.truncated = true;
            break;
        }

        contents.files.add (found.getRelativePathFrom (folder).replaceCharacter ('\\', '/'));
    }

    return contents;
}

juce::String CaptureLibrary::problemWith (const juce::File& file)
{
    juce::FileInputStream in (file);
    if (! in.openedOk())
        return "The file could not be opened. It may have been moved or renamed.";

    if (kindOf (file) == Kind::capture)
    {
        const auto capture = juce::JSON::parse (in);
        if (! capture.hasProperty ("architecture") || ! capture.hasProperty ("weights"))
            return "The file is not a NAM capture, or it is damaged.";
        return {};
    }

    char header[12] = {};
    if (in.read (header, sizeof (header)) != sizeof (header)
        || std::memcmp (header, "RIFF", 4) != 0 || std::memcmp (header + 8, "WAVE", 4) != 0)
        return "The file is not a WAV file, or it is damaged.";
    return {};
}
