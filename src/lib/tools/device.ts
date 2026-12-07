/** Pure helpers for the speech and device pages. No DOM access at import time. */

export function speechSupport(w: { speechSynthesis?: unknown; SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }): { tts: boolean; stt: boolean } {
  return { tts: !!w.speechSynthesis, stt: !!(w.SpeechRecognition || w.webkitSpeechRecognition) };
}

export function mediaErrorText(e: { name: string }): string {
  switch (e.name) {
    case 'NotAllowedError': return "Permission denied: allow the microphone or camera in your browser's site settings, then reload.";
    case 'NotFoundError': return 'No device found.';
    case 'NotReadableError': return 'The device is in use by another app.';
    default: return `Could not start: ${e.name}`;
  }
}
