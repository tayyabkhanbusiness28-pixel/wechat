"use client";

const EMOJIS = [
  "👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉",
  "👏", "💜", "✨", "🚀", "💯", "🤔", "😎", "🥳",
  "🙌", "🤩", "👀", "✅", "⚡", "💬", "📞", "🎥",
];

export default function EmojiPicker({ onSelect }) {
  return (
    <div className="grid grid-cols-8 gap-1 rounded-2xl border border-border bg-surface p-2.5 shadow-xl w-64">
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSelect(emoji)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-base hover:bg-elevated cursor-pointer"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
