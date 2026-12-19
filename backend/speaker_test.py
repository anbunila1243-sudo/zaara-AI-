import asyncio
import os
import tempfile

import edge_tts
import miniaudio
import numpy as np
import sounddevice as sd

TEXT = "வணக்கம், நான் ஜார்விஸ். நீங்கள் என்ன செய்ய வேண்டும்?"
VOICE = "ta-IN-PallaviNeural"
RATE = 24000

path = os.path.join(tempfile.gettempdir(), "jarvis_test.mp3")
asyncio.run(edge_tts.Communicate(TEXT, VOICE).save(path))
audio = miniaudio.decode_file(
    path,
    output_format=miniaudio.SampleFormat.SIGNED16,
    nchannels=1,
    sample_rate=RATE,
)
sd.play(np.frombuffer(audio.samples, dtype=np.int16), RATE)
sd.wait()
print("Done")