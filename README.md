# Atto YOLO architecture

Independent YOLO-style orchestration PoC targeting a strictly Python-free Atto implementation. Draft Atto scalar predicates plus executable JavaScript host references for bounded admission, RGB preprocessing, NMS and an experimental ONNX CPU adapter. No weights or actual trained inference verified.

**Admission blocker:** this draft contains legacy Python verification and fixture transport scripts. They violate the project language policy. Do not execute or ship them; migrate their distinct proof/test obligations to standalone SMT-LIB and Atto, then remove them. The source-policy workflow must remain fail-closed. JavaScript host references are not native Atto guest evidence.

See [RGB layout proof](verification/RGB_LAYOUT.md), [CPU model boundary](reference/host/ONNX_CPU.md), [preprocessing](verification/PREPROCESS.md), [lifecycle](verification/FRAME_LIFECYCLE.md) and [conformance](tests/conformance/README.md). Run `z3 -smt2 verification/rgb-layout.smt2` for the abstract layout model. The host verification workflow and `node examples/synthetic-vision.mjs` are host-only reference checks, not neural inference. Native actor integration, nine-backend qualification, device fences and physical memory bounds remain pending.
