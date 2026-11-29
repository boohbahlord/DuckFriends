/* ---------- the NPCs' voices (the owner's, Nov 28: Justin in words, everyone else babbles) ----------
   speak(who, text, o) plays who's voice saying text, as its bubble shows (game.js for Justin on the boards and in Dead
   Ducks Arcade, characters.js in Duck Cabin, l4dd.js for the merchants). The files are made offline on eSpeak NG
   (tools/voices/build.py, listed in voicelist.js); a line with no file (one I haven't voiced) says nothing. Justin has
   his own voice. Each merchant has one of four babbling voices, kept his, a little higher or lower than the next one
   (o.rate); Babatunde and Omowunmi say their Yoruba lines in their own voices, on Yoruba's tones. */
import { VOICES } from "./voicelist.js";
import { play } from "./sound.js";

const OWN = {
  babatunde: "croak",
  omowunmi: "duckf",
  queen: "annie",
  jill: "duckf",
  veronica: "annie",
  alien: "klatt",
  blocky: "klatt",
}; // (the rest: croak or klatt, by name)
const hash = (t) =>
  [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const voiceOf = (who) =>
  who === "justin" ? "justin" : OWN[who] || ["croak", "klatt"][hash(who) % 2];
const rateOf = (who) =>
  who === "justin" ? 1 : 0.9 + (hash(who + "!") % 5) * 0.05;

export function speak(who, text, o = {}) {
  const v = VOICES[who] && VOICES[who].includes(text) ? who : voiceOf(who),
    n = (VOICES[v] || []).indexOf(text);
  return n < 0 ? null : play(`v/${v}-${n}`, { rate: rateOf(who), ...o });
}
