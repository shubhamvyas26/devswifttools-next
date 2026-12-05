/** Guides for the audio and video tools (src/lib/tools/media.ts and src/components/tools/MediaCapture.tsx). Each claim matches the tool's code. */
import type { G } from './index.ts';

type QA = [string, string];
const PRIVATE: QA = ['Is my file uploaded?', 'No. Your browser decodes, edits and saves the file in this tab. Nothing is sent to a server, and closing the tab discards everything.'];
const FORMATS: QA = ['Which formats can I open?', 'WAV always works. MP3, AAC/M4A, OGG/Opus, FLAC and WebM open whenever your browser can play them, which in current Chrome, Edge, Firefox and Safari is nearly always. The sound track of a video works too.'];
const WAV: QA = ['Why is the result a WAV file?', 'WAV is lossless and plays everywhere, so editing never adds a second round of compression. Files are larger than MP3; compress the result with your music app if size matters.'];
const MANY: QA = ['Can I do several files at once?', 'Yes. Add as many as you like: each gives its own result, and Download all saves them in one ZIP.'];
const DROP = 'Drop one or more audio files on the left, or click to choose them.';
const SAVE = 'Play the result in the page, then download it, or use Download all for a ZIP.';
const audio = (intro: string, step: string, good: string[], faqs: QA[], extra: QA[] = [FORMATS, WAV, MANY, PRIVATE]): G => [intro, [DROP, step, SAVE], good, [...faqs, ...extra]];

const GEN_STEP = 'Press play in the result to listen, and Download to save the WAV file.';
const LOUD: QA = ['Will it hurt my speakers or ears?', 'Start with your volume low. Pure tones and noise can sound much louder than music at the same setting, especially in headphones.'];
const gen = (intro: string, step: string, good: string[], faqs: QA[]): G => [intro, [step, 'The sound is made as soon as you change an option.', GEN_STEP], good, [...faqs, LOUD, ['Is it made on a server?', 'No. The samples are calculated in your browser and saved as a 44.1 kHz WAV file. Nothing is uploaded.']]];

const VDROP = 'Drop a video on the left, or click to choose it.';
const VFMT: QA = ['Which videos work?', 'Anything your browser can play: MP4 (H.264) and WebM everywhere, and MOV or HEVC in Safari and some other browsers. If the video will not open, convert it to MP4 first.'];
const REAL: QA = ['Why does it take as long as the video?', 'The video is played through once in the background and recorded with the browser\'s own encoder. A one-minute clip takes about a minute (less at higher speed). Keep this tab visible while it works, because hidden tabs are slowed down.'];
const OUTFMT: QA = ['What format do I get?', 'WebM (VP9 or VP8 with Opus sound) in Chrome, Edge and Firefox. Safari, and Chrome when you choose MP4, give MP4 (H.264 with AAC). The file name shows which one you got.'];
const VPRIVATE: QA = ['Is my video uploaded?', 'No. The video is played and re-encoded by your browser in this tab. Nothing is sent to a server.'];
const video = (intro: string, step: string, good: string[], faqs: QA[]): G => [intro, [VDROP, step, 'Press Run and keep the tab open while it plays through.', 'Watch the result in the page, then download it.'], good, [...faqs, REAL, OUTFMT, VFMT, VPRIVATE]];
const still = (intro: string, step: string, good: string[], faqs: QA[]): G => [intro, [VDROP, step, 'Download the results, or Download all for a ZIP.'], good, [...faqs, VFMT, VPRIVATE]];

const REC_PRIVATE: QA = ['Is the recording uploaded?', 'No. It is recorded by your browser and kept in this tab\'s memory until you download it. Closing the tab discards it.'];
const PERM: QA = ['It says permission was refused. What now?', 'Click the camera or lock icon in the address bar, allow access for this site, and press the button again. On a Mac, also check System Settings → Privacy & Security for your browser.'];
const rec = (intro: string, steps: string[], good: string[], faqs: QA[]): G => [intro, steps, good, [...faqs, PERM, REC_PRIVATE]];

const GUIDES: Record<string, G> = {
  // ---------- edit audio ----------
  'audio-trimmer': audio(
    'Cut the part you want out of an audio file: a ringtone, a quote from an interview, a clean intro. Give a start and an end in seconds or minutes:seconds, and optionally fade the edges so the cut does not click.',
    'Type the start (such as 0:12.5) and the end; leave the end empty to keep everything to the end. Set a fade length to soften the edges.',
    ['Making a ringtone or alert sound', 'Clipping a quote from a recording', 'Removing a long intro'],
    [['Can I see the waveform to pick times?', 'Not here. Play the file in the result player to find the times, or draw it first with Waveform Viewer.'], ['Is the cut exact?', 'Yes, to the sample: the times are converted to sample positions in the original file.']]),
  'audio-volume': audio(
    'Make audio louder or quieter by a set number of decibels: +6 dB is roughly twice as loud to the ear, −6 dB half. Prevent clipping keeps a boost from distorting by lowering the result just enough when it would go over full scale.',
    'Move the slider to the change you want, between −30 and +30 dB.',
    ['Boosting a quiet voice memo', 'Matching the level of two clips', 'Turning down a loud sound effect'],
    [['What does "clipped" mean?', 'Samples louder than full scale are cut off flat, which sounds harsh. With Prevent clipping on, the result is lowered to just under full scale instead (to −0.1 dBFS).'], ['How is this different from Normalize?', 'Volume changes by a fixed amount. Normalize Audio sets the loudest peak to a target, whatever the starting level.']]),
  'normalize-audio': audio(
    'Bring the loudest moment of a file to a set peak level, such as −1 dBFS, so quiet recordings come up and hot ones come down without clipping. The whole file moves by the same amount, so the dynamics stay as they were.',
    'Pick the peak level; −1 dBFS leaves a little safety room for later conversion to MP3.',
    ['Evening out the levels of several clips', 'Fixing a recording made too quietly', 'Preparing audio for a podcast or video'],
    [['Is this loudness normalization (LUFS)?', 'No. It is peak normalization: it looks at the single loudest sample. Two files with the same peak can still sound different in loudness.'], ['Why did a quiet file barely change?', 'One loud click or pop sets the peak. Trim it out first, then normalize.']]),
  'audio-fade': audio(
    'Fade the start of a track in from silence and the end out to silence. Smooth uses an S-shaped curve that sounds even to the ear; Linear changes at a constant rate.',
    'Set the fade-in and fade-out lengths in seconds (0 for none), and pick the curve.',
    ['Ending a song clip gracefully', 'Removing clicks at cut points', 'Preparing background music'],
    [['Can the fades overlap on a short clip?', 'Yes. Both are applied, so a 2-second clip with 2-second fades rises and falls the whole way through.']]),
  'audio-speed': audio(
    'Play audio faster or slower, like changing the speed of a tape: at 2× it takes half the time and sounds an octave higher. To change the speed without the pitch, use Change Tempo instead.',
    'Set the speed from 0.25× to 4×.',
    ['Chipmunk or slow-motion voice effects', 'Speeding up a slow recording', 'Matching a clip to a video'],
    [['Why does the pitch change?', 'Because the samples are read faster or slower, which is exactly what happens to pitch on a tape or record. Change Tempo (Keep Pitch) avoids it.']]),
  'audio-tempo': audio(
    'Change how fast audio plays without changing its pitch, so speech stays natural at 1.5× and music stays in key when slowed down for practice. It uses WSOLA: short overlapping slices of the sound are lined up with each other and joined.',
    'Set the tempo from 0.5× to 2×.',
    ['Slowing a solo down to learn it', 'Listening to lectures faster', 'Fitting a voiceover to a set length'],
    [['Why are there slight artifacts?', 'Time-stretching is always a compromise. Speech and steady music sound clean between 0.75× and 1.5×; sharp drums and extreme settings can sound phasey.']]),
  'audio-pitch': audio(
    'Shift the pitch of audio up or down by semitones while keeping its length: +12 is an octave up, −12 an octave down. It time-stretches with WSOLA and then resamples, so tempo stays the same.',
    'Pick the shift, from −12 to +12 semitones.',
    ['Changing the key of a backing track', 'Deepening or raising a voice', 'Matching a sample to a song'],
    [['Will a voice sound natural?', 'Small shifts (±2 or ±3) do. Larger shifts also move the formants, the resonances of the voice, so it sounds like a different-sized person.']]),
  'reverse-audio': audio(
    'Play a sound backwards: every sample in reverse order, on every channel. Useful for effects, backmasking checks, and reverse-reverb swells.',
    'There is nothing to set: each file is reversed as soon as you add it.',
    ['Sound design and transitions', 'Checking for hidden messages', 'Reverse cymbal and reverb swells'],
    [['Is any quality lost?', 'No. The samples are only reordered, and WAV saves them without compression.']]),
  'remove-silence': audio(
    'Cut long pauses out of a recording, such as dead air in a podcast, gaps in a voice memo, or silence before and after a take. Pauses quieter than the threshold and longer than the minimum are removed, keeping a short edge so speech does not sound clipped.',
    'Set how quiet counts as silence (−45 dB suits most voice recordings; raise it for noisy rooms), the shortest pause to cut, and how much to keep at each edge.',
    ['Tightening a podcast or lecture', 'Cleaning up voice notes', 'Removing silence at the start and end'],
    [['It cut nothing. Why?', 'The background noise is louder than the threshold. Raise it towards −35 dB, or check the level with Audio Inspector.'], ['Can it cut breaths or "um"s?', 'No. Only quiet stretches are cut; anything above the threshold stays.']]),
  'stereo-to-mono': audio(
    'Change how the channels of a file are arranged: mix stereo down to mono, copy mono to both sides, keep only the left or right channel, or swap them.',
    'Pick the output: mono mix, stereo, left only, right only, or swapped.',
    ['Fixing a recording with sound on one side only', 'Halving the size of a voice file', 'Swapping reversed channels'],
    [['Can mixing to mono lose sound?', 'If the left and right channels are out of phase, those parts cancel when mixed. That is rare in normal recordings.']]),
  'audio-joiner': [
    'Join two or more audio files end to end into one WAV, in the order you add them. Add a gap of silence between files, or fade the joins. Files with different sample rates are converted to match the first one.',
    ['Drop two or more audio files on the left, in order.', 'Set a gap in seconds, and a fade for each join if you want smooth transitions.', 'Download the joined file.'],
    ['Combining parts of a recording', 'Making a playlist or mix', 'Joining voice notes'],
    [['Does "crossfade" overlap the files?', 'No. Each file is faded out and the next faded in, back to back. The total length stays the sum of the files plus gaps.'], ['Mono and stereo together?', 'Fine: the result has as many channels as the widest file, and mono files are copied to both sides.'], FORMATS, WAV, PRIVATE],
  ],
  'audio-converter': audio(
    'Convert MP3, M4A, OGG, FLAC or WebM audio to WAV, and optionally change the sample rate (48, 44.1, 22.05, 16 or 8 kHz) or the channels. WAV is the format most editors, DAWs and speech tools accept.',
    'Keep the original sample rate and channels, or pick new ones; 16 kHz mono suits speech recognition.',
    ['Preparing audio for an editor or DAW', 'Getting 16 kHz mono WAV for speech-to-text', 'Converting a video\'s sound track'],
    [['Can it convert to MP3?', 'Not yet. It saves WAV, which every MP3 encoder accepts.'], ['How is the sample rate changed?', 'By linear interpolation between samples. That is fine for speech; for critical music work, use a dedicated resampler.']]),

  // ---------- generate ----------
  'tone-generator': gen(
    'Generate a test tone at any frequency from 1 Hz to 22 kHz, as a sine, square, sawtooth or triangle wave, for up to 10 minutes. Handy for tuning, testing speakers and checking hearing range.',
    'Type the frequency in hertz (440 Hz is the A above middle C), pick the waveform, length and level.',
    ['Testing speakers and headphones', 'Tuning an instrument to A440', 'Hearing range checks'],
    [['Why do square and sawtooth sound harsh at high notes?', 'They are drawn directly, not band-limited, so very high notes fold back into lower ones (aliasing). Sine is always clean.']]),
  'noise-generator': gen(
    'Generate white, pink or brown noise for focus, sleep, masking or testing. White has equal energy at every frequency (a hiss); pink falls by 3 dB an octave (like rain); brown falls faster (like a waterfall or wind).',
    'Pick the color, the length (up to 10 minutes) and the level.',
    ['Background sound for focus or sleep', 'Masking conversation', 'Testing speakers and room acoustics'],
    [['How is pink noise made?', 'White noise is passed through a set of filters (Paul Kellet\'s method), accurate to within a fraction of a dB across the audible range.'], ['Can I loop it?', 'Yes. Each file fades in and out over 30 ms, so a looping player has no click.']]),
  'frequency-sweep': gen(
    'Generate a tone that glides from one frequency to another, such as 20 Hz to 20 kHz over 10 seconds. Logarithmic sweeps spend equal time on each octave, which matches how we hear; linear sweeps spend equal time on each hertz.',
    'Set the start and end frequency, the length, the scale and the level.',
    ['Finding speaker and room resonances', 'Testing your hearing range', 'Measuring frequency response'],
    [['Can it sweep downwards?', 'Yes. Give a higher start than end.']]),
  'binaural-beats': gen(
    'Generate binaural beats: a slightly different tone in each ear, such as 195 Hz left and 205 Hz right, which your brain hears as a 10 Hz beat. Use headphones; on speakers the effect disappears.',
    'Set the carrier frequency, the beat (1 to 40 Hz), the length in minutes and the level.',
    ['Meditation and relaxation sessions', 'Experimenting with focus audio', 'Demonstrating how hearing works'],
    [['Do binaural beats change brain waves?', 'The research is mixed. They are pleasant to many people, but there is no strong evidence for medical or cognitive effects.'], ['Why do I need headphones?', 'Each ear must hear only its own tone. On speakers the two mix in the air into an ordinary beating sound.']]),
  'dtmf-generator': gen(
    'Generate DTMF (touch-tone) audio for any phone number: the pair of tones each keypad key sends, with the standard frequencies. A comma inserts a half-second pause.',
    'Type the keys: digits, * and #, and A to D. Spaces and dashes are ignored. Set the tone length and the gap.',
    ['Testing phone systems and IVR menus', 'Sound effects for video', 'Learning how touch-tone dialing works'],
    [['Which frequencies are used?', 'Rows 697, 770, 852 and 941 Hz, and columns 1209, 1336, 1477 and 1633 Hz. Each key plays its row and column together.']]),

  // ---------- inspect ----------
  'audio-inspector': [
    'See what is inside an audio file: format, duration, sample rate, channels, average bitrate, peak level, RMS loudness, headroom, clipped samples, how much of it is silent, and DC offset. Works with the sound track of a video, too.',
    [DROP, 'Read the report, and copy it with the copy button.'],
    ['Checking a recording before editing it', 'Finding clipping or a recording made too quietly', 'Checking a file\'s sample rate and channels'],
    [['Is the sample rate the file\'s own?', 'For WAV, yes. Other formats are decoded by the browser, which may convert to your sound card\'s rate (often 48 kHz).'], ['What counts as silence?', 'Stretches of 50 ms in which no sample goes above about −50 dBFS.'], FORMATS, PRIVATE],
  ],
  'audio-waveform': audio(
    'Draw an audio file as a waveform image: the minimum and maximum of each slice of time, one lane per channel, in the colors you choose. Use it for thumbnails, podcast artwork or finding the times to cut.',
    'Set the width and height in pixels, the wave color and the background.',
    ['Podcast and social media artwork', 'Seeing where the loud and quiet parts are', 'Documentation and slides'],
    [['Can I get a transparent background?', 'Not yet: the background is filled with the color you pick.']], [FORMATS, MANY, PRIVATE]),
  'audio-spectrogram': audio(
    'See the frequencies in a sound over time: time runs left to right, pitch bottom to top on a log scale from 20 Hz, and loudness is color over an 80 dB range. Hums, whistles, birdsong and compression artifacts all show up clearly.',
    'Set the size in pixels and the detail: Fine (4096-point FFT) separates close pitches better, Fast is quicker.',
    ['Finding hum or noise to filter', 'Checking whether an MP3 was upscaled from low quality', 'Studying birdsong or music'],
    [['How do I spot a fake lossless file?', 'Real CD-quality audio reaches up to about 20 kHz. A sharp cutoff at 16 kHz means the file was once a low-bitrate MP3.']], [FORMATS, MANY, PRIVATE]),
  'video-inspector': [
    'See what is inside a video file: format, duration, average bitrate, resolution and aspect ratio, and for MP4 and MOV files every track with its codec (H.264, HEVC, AV1, AAC, Opus and more).',
    ['Drop one or more videos on the left, or click to choose them.', 'Read the report, and copy it with the copy button.'],
    ['Checking a file before uploading it somewhere', 'Finding out why a video will not play', 'Seeing whether a video has a sound track'],
    [['Why are the tracks missing for some files?', 'Tracks and codecs are read from MP4 and MOV structure. For WebM and others, only what the browser reports (duration and resolution) is shown.'], ['Can it read a video my browser cannot play?', 'Partly: the container is still read, so you see the codecs, which often explains why it will not play.'], VPRIVATE],
  ],

  // ---------- video ----------
  'video-trim': video(
    'Keep only the part of a video you want, from a start time to an end time. Sound comes along. Use seconds (12.5) or minutes:seconds (1:05).',
    'Type the start and the end; leave the end empty to keep everything to the end.',
    ['Cutting a clip to share', 'Removing the start and end of a screen recording', 'Shortening a video for a message'],
    [['Is the cut frame-exact?', 'Close: the recording starts at the nearest frame the browser can seek to, usually within a frame or two.']]),
  'video-crop': video(
    'Crop a video to a new shape: square for feeds, 9:16 for Reels, Shorts and TikTok, 16:9, 4:3, 4:5, or any box you type. Preset shapes take the largest centered box that fits.',
    'Pick a shape, or Custom and type x, y, width and height in pixels.',
    ['Making vertical clips from landscape video', 'Square videos for feeds', 'Cutting out a part of the frame'],
    [['Can I move the crop off center?', 'Choose Custom and type the box. Video Metadata tells you the frame size.']]),
  'video-resize': video(
    'Scale a video to a new width, such as 1280 for 720p or 1920 for 1080p. The height follows to keep the shape, rounded to an even number as encoders require.',
    'Type the width in pixels.',
    ['Shrinking a 4K video for sharing', 'Matching a size an upload form demands', 'Making a lighter copy for the web'],
    [['Can it make a video larger?', 'Yes, but it gets no sharper: the pixels are only stretched.']]),
  'video-compress': video(
    'Make a video file smaller by re-encoding it at a lower bitrate and, if it is wider than you need, a smaller size. Small (1 Mbps) suits messages, Medium (2.5 Mbps) most sharing, High (5 Mbps) keeps more detail.',
    'Pick the quality and the largest width to keep.',
    ['Fitting a video under an email or chat limit', 'Making screen recordings lighter', 'Saving storage'],
    [['How small will it be?', 'Roughly the bitrate times the length: 2.5 Mbps is about 19 MB a minute, plus the sound. A video that already has a low bitrate may not shrink.']]),
  'video-rotate': video(
    'Turn a sideways or upside-down video the right way up (90°, 180° or 270°), or mirror it horizontally or vertically. The frame size swaps for quarter turns.',
    'Pick the turn or the flip.',
    ['Fixing phone videos recorded sideways', 'Un-mirroring a selfie video', 'Turning a portrait clip to landscape'],
    [['My video already shows the right way in some players. Why?', 'Phones often store a rotation flag instead of turning the pixels. The browser applies that flag when it plays, so check the preview before rotating further.']]),
  'video-speed': video(
    'Speed a video up (up to 4×) for timelapses and tutorials, or slow it down (down to 0.25×) for slow motion. The sound plays at the same speed, with its pitch kept.',
    'Set the speed.',
    ['Timelapses from long recordings', 'Slow-motion replays', 'Shortening tutorials'],
    [['Does slow motion add frames?', 'No: frames are shown for longer, so very slow speeds look steppy. Smooth slow motion needs footage shot at a high frame rate.']]),
  'mute-video': video(
    'Make a copy of a video with no sound track, for silent loops, background videos, or sharing without the original audio.',
    'There is nothing to set.',
    ['Background videos for websites', 'Removing private conversations', 'Preparing a clip for new music'],
    [['Is the picture re-encoded?', 'Yes. The whole video is recorded again without sound, so expect the usual small loss of quality.']]),
  'video-converter': video(
    'Re-encode a video as MP4 or WebM with your browser\'s own encoder, such as a MOV from an iPhone into a WebM for the web, or a WebM screen recording into MP4 in browsers that can record MP4.',
    'Pick MP4 or WebM. If the browser cannot record the format you picked, it uses the other one, and the file name says which.',
    ['Making a video play in more places', 'Converting screen recordings', 'Getting a WebM for a website'],
    [['Which browsers can make MP4?', 'Safari, and Chrome and Edge from version 126 or so. Firefox makes WebM.']]),
  'video-to-gif': still(
    'Turn a clip from a video into an animated GIF: choose the start, length (up to 30 s), frame rate and width. Each frame gets its own 256-color palette for the best colors GIF allows.',
    'Set the start and length in seconds, the frames per second and the width, then press Run.',
    ['Reaction GIFs and memes', 'Product demos in docs and READMEs', 'Animations for chats that do not autoplay video'],
    [['Why is the GIF so large?', 'GIF compresses poorly. Lower the frame rate (10 to 12 fps is plenty), the width, or the length.'], ['Is there sound?', 'No. GIF is pictures only.']]),
  'video-frames': still(
    'Save stills from a video as JPEG, PNG or WebP: one every few seconds, a set number spread evenly through the video, or at exact times you list. Images are full size.',
    'Pick how to take frames, then the interval, the count, or the times (such as 0:05, 0:12, 1:30), and the format.',
    ['Grabbing a thumbnail for a video', 'Pulling screenshots from a recording', 'Making frames for analysis or training data'],
    [['Is there a limit?', 'Up to the Max frames you set (1000 at most), so a long video with a short interval does not fill your memory.']]),
  'video-thumbnails': still(
    'Make a contact sheet: a grid of frames taken evenly through a video, with timestamps, under a header with the file name, length and size. Good for previewing a video without playing it.',
    'Set the columns, rows and thumbnail width, and whether to show times.',
    ['Previewing long recordings', 'Storyboards and reviews', 'Cataloguing a video library'],
    [['What format is the sheet?', 'A JPEG, which keeps the file small even with many frames.']]),
  'extract-audio': [
    'Save the sound track of a video as a WAV file: from MP4, WebM or MOV, whatever your browser can decode. Use it to edit the sound separately, transcribe it, or keep just the music.',
    ['Drop one or more videos on the left, or click to choose them.', 'The sound of each is extracted right away.', SAVE],
    ['Getting the audio of a talk for transcription', 'Keeping the music from a clip', 'Editing sound in an audio app'],
    [['Why WAV and not MP3?', 'WAV keeps the decoded sound exactly. Your audio app or another converter can then make an MP3 at the size you want.'], ['It says there is no sound. Why?', 'The video has no audio track, or one in a codec the browser cannot decode (some MOV files use formats only Safari plays).'], MANY, VPRIVATE],
  ],

  // ---------- record ----------
  'screen-recorder': rec(
    'Record your whole screen, one window or a browser tab, with the tab\'s sound and your microphone mixed in. No extension or install: it uses your browser\'s own screen sharing and recorder.',
    ['Choose whether to include your microphone.', 'Press Choose screen & record, and pick a screen, window or tab in the browser\'s dialog. To record a tab\'s sound, pick the tab and turn on "Share tab audio".', 'Press Stop, or use the browser\'s Stop sharing button. The recording appears on the right, ready to play and download.'],
    ['Bug reports and how-to videos', 'Recording a presentation or demo', 'Saving a video call for later (with permission)'],
    [['Is there a time limit?', 'No, but the recording is kept in memory, roughly 20 to 60 MB a minute, so very long recordings can slow the tab.'], ['What format is the recording?', 'WebM in Chrome, Edge and Firefox, MP4 in Safari. Convert with Video Converter if you need the other.'], ['Can it record on a phone?', 'Most mobile browsers do not allow screen capture. Use your phone\'s built-in screen recorder.']]),
  'webcam-recorder': rec(
    'Record video and sound from your camera and microphone, straight to a file. Preview yourself first, mirrored like a mirror if you like, then record as many takes as you need.',
    ['Press Start recording and allow the camera and microphone.', 'Press Stop when you are done. Each take appears on the right.', 'Play the takes and download the ones you want.'],
    ['Video messages and intros', 'Testing your camera and mic before a call', 'Quick talking-head clips'],
    [['Is the recording mirrored?', 'No. Mirror changes only the preview; the recording shows you as others see you.'], ['Which camera is used?', 'Your browser\'s default. Change it in the camera icon of the address bar, or in your browser settings.']]),
  'voice-recorder': rec(
    'Record your microphone to an audio file, with a live level meter so you can see that it hears you. Record as many takes as you like, play them back, and download the ones you keep.',
    ['Press Start recording and allow the microphone.', 'Speak; the bar shows your level. Press Stop when you are done.', 'Play the take, and download it.'],
    ['Voice memos and notes', 'Testing a microphone', 'Recording a voiceover draft'],
    [['What format is it?', 'WebM or Ogg (Opus) in Chrome, Edge and Firefox; M4A (AAC) in Safari. To get WAV, open the file in Audio to WAV Converter.'], ['Why does my voice sound quiet?', 'Move closer to the microphone, or raise its input level in your system settings. Normalize Audio fixes it afterwards.']]),
  'webcam-photo': rec(
    'Take a photo with your webcam, with an optional 3 or 10 second timer, mirrored like a selfie or as the camera sees. Photos are full camera resolution JPEGs, up to 1080p on most webcams.',
    ['Press Take photo and allow the camera.', 'Set a timer if you want time to get ready, and choose whether to mirror.', 'Each photo appears on the right; download the ones you like.'],
    ['Profile pictures', 'Quick photos of documents or objects', 'Checking that your camera works'],
    [['Can I take several?', 'Yes. Each press adds a photo to the list.'], ['Why does text look backwards?', 'Mirror flips the picture like a mirror. Turn it off for photos of documents or signs.']]),
};

export const AV = GUIDES;
