// A face is one literal run. Keep the original code points for selection,
// copy and sharing. Ordinary parenthetical prose and hard line breaks stay text.
const face = /([（(][^()（）\r\n]{0,10}[▽△∀ωᴗ﹏ᗜ◡╥ಠ≧≦•´｀눈ツ˘˙〃✧дД益皿ヮ◕][^()（）\r\n]{0,10}[)）])/gu;

export function chatText(text: string) {
  if (!text.includes("(") && !text.includes("（")) return text;
  const parts = text.split(face);
  if (parts.length === 1) return text;
  return parts.map((value, index) =>
    index % 2 && !/[\p{Script=Han}\p{Script=Latin}\d]/u.test(value)
      ? <code className="chat-face" key={index}>{value}</code>
      : value
  );
}
