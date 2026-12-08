# Atto YOLO architecture

Python-free independent YOLO-style orchestration PoC. Draft Atto scalar predicates plus executable JavaScript host references for bounded admission, RGB preprocessing, NMS and an experimental ONNX CPU adapter. No weights or actual trained inference verified.

See [CPU model boundary](reference/host/ONNX_CPU.md), [preprocessing](verification/PREPROCESS.md), [lifecycle](verification/FRAME_LIFECYCLE.md) and [conformance](tests/conformance/README.md). Run the host verification scripts in `.github/workflows/bounded-model.yml`; run `node examples/synthetic-vision.mjs` for a synthetic detection example, not neural inference. Native actor integration, nine-backend qualification, device fences and physical memory bounds remain pending.
