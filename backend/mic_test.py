import sys
import numpy as np
import sounddevice as sd

TARGET_SR = 16000
device = int(sys.argv[1]) if len(sys.argv) > 1 else None

info = sd.query_devices(device, "input")
native_sr = int(info["default_samplerate"])
channels = min(int(info["max_input_channels"]), 2)
print(f"Using: [{device}] {info['name']} @ {native_sr} Hz, {channels} ch")

def record(seconds: float) -> np.ndarray:
    raw = sd.rec(int(native_sr * seconds), samplerate=native_sr,
                 channels=channels, dtype="float32", device=device)
    sd.wait()
    mono = raw.mean(axis=1) if channels > 1 else raw.flatten()
    if native_sr != TARGET_SR:
        n = int(len(mono) * TARGET_SR / native_sr)
        mono = np.interp(np.linspace(0, len(mono) - 1, n),
                         np.arange(len(mono)), mono).astype(np.float32)
    return mono

print("\n1) 2 seconds-ku ottama irunga (silence test)...")
silence = record(2)
print(f"   Silence RMS: {np.sqrt(np.mean(silence**2)):.4f}")

print("\n2) Ippo 3 seconds-ku normal-a pesunga...")
speech = record(3)
print(f"   Speech RMS:  {np.sqrt(np.mean(speech**2)):.4f}")
print(f"   Speech Peak: {np.max(np.abs(speech)):.4f}")