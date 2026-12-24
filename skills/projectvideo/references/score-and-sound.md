# Score and sound
## Default production sound

No music unless requested. Use licensed field recordings for suitable ambience and Foley. No looping chirps or synthetic impacts. See `kit/foley/README.md` and use `node kit/tools/import-foley.mjs <input> --surface <s> --footwear <f> --source <url> --license <lic>` to convert real CC0 recordings to mono 48 kHz PCM16 WAV (saved as `approved: false` until auditioned). Set inputs/sound.json surface, footwear and actor overrides keyed by cast name (e.g. Hana-0). Set enabled false to mute steps. Set cuts to extra discontinuity frame numbers. Use the generated raniDriver feet poses. A successful ordered full timeline audit via kit/tools/render.mjs produces work/steps.json and work/steps.wav. Partial checks do not refresh these files. Verify event count, sync, perspective and level. Blend matched steps into the audio master before encoding, preserving dialogue. Omit stale or empty stems. Keep unneeded sounds silent.

## Score changes only when music is requested

Keep snare and snare-like bursts out of the default sound palette, including footsteps, doors, impacts and the score. Prefer quiet recorded contact foley that fits the material, footwear and distance. Leave unmatched contacts silent. Time a step from the authored landing frame and vary the pressure and perspective. Skip a cue when silence better serves the beat. Listen to the stem alone and under voice. Keep raw noise bursts and drum substitutes out of contact cues.

Mark where music enters, changes, drops to room tone, and resolves. Choose a musical palette that fits the emotional register and period. Assign background ambience to places and eras, and reserve foreground effects for a cause the viewer can see or hear. When a tradition has a specific musical practice, verify the reference for the intended instrument or rhythm. Describe an original approximation as such.

- Choose an original composition, a suitable track with established usage rights, or generated score when the available workflow supports it. Test the strongest cue under the actual narrator before building the whole score. Prefer musical phrasing, coherent instrument tone, and quiet textures under speech. If the available cue sounds thin, buzzy, or intrusive, replace it or use fitting ambience and silence.
- A motif can return when an idea or character returns. Re-orchestrate it, change harmony or rhythm, remove layers, or let it resolve differently. On extended narration, arrange separate sections with phrase-level changes and transitions. Avoid tiling an identical short cue across several beats or replaying the same bell or impact on every cut. Use variation in timing, dynamics, and timbre for repeated on-screen actions.
- An example for a reflective story is a sparse textured opening, music thinning before the reveal, a distinct rhythmic cue that begins with the performance, and open space for the closing line. Use only the shifts the story warrants. Bridge picture cuts with a shared ambience or a musical tail when it helps the transition. Use short fades at stem edits to avoid clicks.

## Mix for the actual narrator

Keep the original narration intact. Fit music, ambience, and effects in separate stems. Use speech-active measurements or the same gated RMS method as a comparison, then set levels by phrase using the mixed preview.

- For a quiet or reflective take, music around 10–15 dB below active narration is a starting point. Pull it back or leave space wherever consonants, names, or softer words get masked. Let it rise in useful pauses and fall with gradual automation on the music stem. An explicit 50% amplitude request is about −6 dB and takes precedence. A single track-wide ratio does not assure intelligibility.
- Match effects to distance and intent. Use leading transients for purposeful accents, reduce distracting peaks, and vary which actions receive an audible accent. Adjust the bed's register, density, and if needed its EQ before chasing loudness. A brief phone-speaker or mono check can expose a melodic line competing with speech.
- Preview a quiet narrated passage, a dense action or transition, and the ending. Compare the final mix with the narration solo to find covered words, hard edit points, repetitive cues, or excess low end. If the same backing phrase draws attention across cuts, change its placement or arrangement and audition again. Distinguish dialogue clarity, musical taste, and technical measurements when reporting the check.
- Use a shared master gain and a peak limiter near −1 dBFS, with headroom for AAC overshoot. Prefer a lower master level to sustained limiting. Check the encoded ending for intact final words and tails.

