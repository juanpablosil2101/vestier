/** Identificador público de OAuth (no es un secreto): solo funciona desde el dominio autorizado. */
export const GOOGLE_CLIENT_ID = '831779379048-0cfgdu32li6rniaidhl2elujlm9hfm6a.apps.googleusercontent.com'
export const GOOGLE_PROJECT_NUMBER = '831779379048'
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const MP_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
export const LITE_WASM = 'https://cdn.jsdelivr.net/npm/@litertjs/core@2.6.0/wasm/'
const MP = 'https://storage.googleapis.com/mediapipe-models'
export const MODELS = {
  pose: MP + '/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  poseLite: MP + '/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  selfie: MP + '/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
  poseLm: 'https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/pose_landmark_full.tflite',
  face: 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/face_detection_short_range.tflite',
  ormbg: 'onnx-community/ormbg-ONNX',
  birefnet: 'onnx-community/BiRefNet_lite-ONNX',
}
export const GEMINI_TEXT = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']
export const GEMINI_IMAGE = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image']
export const IMAGE_USD = 0.034
/** Espacios oficiales de Black Forest Labs: gratuitos, con cupo y con filtro de contenido fijo. Se prueban en orden. */
export const SPACES = [
  { id: 'black-forest-labs/flux-3-image-klein', api: '/generate', mode: 'Distilled (16 steps)', steps: 14, max: 1216, upsample: true },
  { id: 'black-forest-labs/FLUX.2-klein-4B', api: '/infer', mode: 'Distilled (4 steps)', steps: 4, max: 1024, upsample: false },
]
