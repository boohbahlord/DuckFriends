/* ---------- Justin's voice (the owner's, Nov 28: Justin in words) ----------
   speak(who, text, o) plays who's voice saying text, as its bubble shows (game.js on the boards, characters.js in Duck
   Cabin). The files are made offline on eSpeak NG (tools/voices/build.py, listed in voicelist.js); a line with no file
   (one I haven't voiced), or anyone but Justin, says nothing. (The merchants' babble went with Dead Ducks Arcade.) */
import { VOICES } from "./voicelist.js";
import { play } from "./sound.js";

export function speak(who, text, o = {}) {
  const n = (VOICES[who] || []).indexOf(text);
  return n < 0 ? null : play(`v/${who}-${n}`, o);
}
