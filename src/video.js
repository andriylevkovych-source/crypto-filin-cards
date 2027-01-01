// Sends a video from a public Telegram post to the editorial chat with approval buttons.
// Usage: TG_BOT_TOKEN=... node src/video.js <channel/postId> <captionBase64> [chatId]
// Falls back to a text draft when the post has no downloadable video or it is too big.
const POST = process.argv[2];
const CAPTION = Buffer.from(process.argv[3] || '', 'base64').toString('utf8').slice(0, 1024);
const CHAT = process.argv[4] || '542232764';
const TOKEN = process.env.TG_BOT_TOKEN;
const MAX = 49 * 1024 * 1024;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MARKUP = JSON.stringify({ inline_keyboard: [[{ text: '✅ Опубликовать', callback_data: 'approve_filin_v2' }, { text: '❌ Отклонить', callback_data: 'reject_filin_v2' }], [{ text: '✏️ Редактировать', callback_data: 'edit_filin_v2' }]] });

async function tg(method, form) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', body: form });
  const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}

function baseForm() {
  const f = new FormData();
  f.append('chat_id', CHAT); f.append('parse_mode', 'HTML'); f.append('reply_markup', MARKUP);
  return f;
}

async function findVideo() {
  const r = await fetch(`https://t.me/${POST}?embed=1&mode=tme`, { headers: { 'User-Agent': UA } });
  const h = await r.text();
  const wrap = h.split('tgme_widget_message_video_wrap')[1];
  if (!wrap) return { why: 'в посте нет видео' };
  const m = wrap.split('</div>')[0].match(/<video[^>]*\ssrc="([^"]+)"/);
  if (!m) return { why: 'видео закрыто для веб-просмотра (слишком большое)' };
  const dur = (h.match(/message_video_duration[^>]*>([\d:]+)</) || [])[1];
  return { url: m[1].replace(/&amp;/g, '&'), dur };
}

(async () => {
  if (!TOKEN) throw new Error('TG_BOT_TOKEN secret is missing');
  if (!/^[\w]+\/\d+$/.test(POST || '')) throw new Error(`bad post id: ${POST}`);
  let why;
  try {
    const v = await findVideo();
    if (v.url) {
      const r = await fetch(v.url, { headers: { 'User-Agent': UA, Referer: 'https://t.me/' } });
      const len = +r.headers.get('content-length') || 0;
      if (!r.ok) why = `не удалось скачать (${r.status})`;
      else if (len > MAX) why = `видео ${Math.round(len / 1048576)} МБ — больше лимита`;
      else {
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > MAX) why = `видео ${Math.round(buf.length / 1048576)} МБ — больше лимита`;
        else {
          const f = baseForm();
          f.append('caption', CAPTION); f.append('supports_streaming', 'true');
          f.append('video', new Blob([buf], { type: 'video/mp4' }), 'video.mp4');
          const res = await tg('sendVideo', f);
          console.log(`video sent: message ${res.message_id}, ${(buf.length / 1048576).toFixed(1)} MB, ${v.dur || '?'}`);
          return;
        }
      }
    } else why = v.why;
  } catch (e) { why = e.message; }
  console.log(`fallback to text: ${why}`);
  const f = baseForm(); f.append('text', CAPTION);
  const res = await tg('sendMessage', f);
  console.log(`text sent: message ${res.message_id}`);
})().catch(e => { console.error(e.message); process.exit(1); });
