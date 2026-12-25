#include "NamStateCodec.h"

namespace NamStateCodec
{
namespace
{
constexpr const char* marker = "###NeuralAmpModeler###";
constexpr int maxVersionBytes = 64;
constexpr int maxPathBytes = 8192;

struct Field
{
    int start = 0;
    int end = 0;
    juce::String text;
};

struct Chunk
{
    Field capture, impulseResponse;
};

std::optional<Field> readField (const juce::MemoryBlock& block, int start, int maxBytes)
{
    const auto size = (int) block.getSize();
    if (start < 0 || start + 4 > size)
        return {};

    const auto* data = static_cast<const char*> (block.getData());
    const auto length = (int) juce::ByteOrder::littleEndianInt (data + start);
    if (length < 0 || length > maxBytes || length > size - start - 4)
        return {};

    const auto* text = data + start + 4;
    for (int i = 0; i < length; ++i)
        if ((juce::uint8) text[i] < 0x20)
            return {};

    return Field { start, start + 4 + length, juce::String::fromUTF8 (text, length) };
}

/** Where the marker's own field starts, or -1. */
int findMarker (const juce::MemoryBlock& block)
{
    const auto length = (int) std::strlen (marker);
    const auto* data = static_cast<const char*> (block.getData());

    for (int start = 0; start + 4 + length <= (int) block.getSize(); ++start)
        if ((int) juce::ByteOrder::littleEndianInt (data + start) == length
            && std::memcmp (data + start + 4, marker, (size_t) length) == 0)
            return start;

    return -1;
}

std::optional<Chunk> readChunk (const juce::MemoryBlock& block, int markerStart)
{
    const auto version = readField (block, markerStart + 4 + (int) std::strlen (marker), maxVersionBytes);
    if (! version)
        return {};

    const auto capture = readField (block, version->end, maxPathBytes);
    if (! capture)
        return {};

    const auto impulseResponse = readField (block, capture->end, maxPathBytes);
    if (! impulseResponse)
        return {};

    return Chunk { *capture, *impulseResponse };
}

void writeField (juce::MemoryOutputStream& out, const juce::String& text)
{
    out.writeInt ((int) text.getNumBytesAsUTF8());
    out.write (text.toRawUTF8(), text.getNumBytesAsUTF8());
}

/** JUCE keeps a VST3's state as XML with one element for each interface that
    saved something, each holding that interface's bytes. */
std::unique_ptr<juce::XmlElement> decodeState (const juce::String& base64State)
{
    juce::MemoryOutputStream bytes;
    if (! juce::Base64::convertFromBase64 (bytes, base64State))
        return {};

    return juce::AudioProcessor::getXmlFromBinary (bytes.getData(), (int) bytes.getDataSize());
}

/** Not standard base64: MemoryBlock's own "<size>.<characters>" form. */
juce::MemoryBlock bytesOf (const juce::XmlElement& element)
{
    juce::MemoryBlock block;
    block.fromBase64Encoding (element.getAllSubText().trim());
    return block;
}
}

std::optional<Paths> read (const juce::String& base64State)
{
    const auto xml = decodeState (base64State);
    if (xml == nullptr)
        return {};

    for (const auto* element : xml->getChildIterator())
    {
        const auto block = bytesOf (*element);
        if (const auto start = findMarker (block); start >= 0)
            if (const auto chunk = readChunk (block, start))
                return Paths { chunk->capture.text, chunk->impulseResponse.text };
    }

    return {};
}

Result rewrite (const juce::String& base64State,
                std::optional<juce::String> capture,
                std::optional<juce::String> impulseResponse,
                juce::String& rewritten)
{
    const auto xml = decodeState (base64State);
    if (xml == nullptr)
        return Result::notNamState;

    bool found = false;

    // Every element with the marker, since JUCE applies them in turn and a
    // later one holding the old path would undo the change.
    for (auto* element : xml->getChildIterator())
    {
        const auto block = bytesOf (*element);
        const auto start = findMarker (block);
        if (start < 0)
            continue;

        const auto chunk = readChunk (block, start);
        if (! chunk)
            return Result::unsupportedLayout;

        juce::MemoryOutputStream out;
        out.write (block.getData(), (size_t) chunk->capture.start);
        writeField (out, capture.value_or (chunk->capture.text));
        writeField (out, impulseResponse.value_or (chunk->impulseResponse.text));
        out.write (block.begin() + chunk->impulseResponse.end,
                   block.getSize() - (size_t) chunk->impulseResponse.end);

        element->deleteAllChildElements();
        element->addTextElement (out.getMemoryBlock().toBase64Encoding());
        found = true;
    }

    if (! found)
        return Result::notNamState;

    juce::MemoryBlock binary;
    juce::AudioProcessor::copyXmlToBinary (*xml, binary);
    rewritten = juce::Base64::toBase64 (binary.getData(), binary.getSize());
    return Result::ok;
}
}
