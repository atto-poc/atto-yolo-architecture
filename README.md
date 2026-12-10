# Atto YOLO architecture

Independent YOLO-style orchestration PoC targeting a strictly Python-free Atto implementation. Draft Atto scalar predicates plus executable JavaScript host references for bounded admission, RGB preprocessing, NMS and an experimental ONNX CPU adapter. No weights or actual trained inference verified.

**Qualification boundary:** all legacy mathematical and fixture-transport Python files have been replaced by standalone SMT-LIB and experimental typed native C verification helpers. The JavaScript adapter invokes a trusted bounded controller and worker with strict diagnostics; no production admission is implied. The source-policy workflow remains fail-closed. JavaScript host references are not native Atto guest evidence; integrated native fixture CI is required.

See [RGB layout proof](verification/RGB_LAYOUT.md), [CPU model boundary](reference/host/ONNX_CPU.md), [preprocessing](verification/PREPROCESS.md), [lifecycle](verification/FRAME_LIFECYCLE.md) and [conformance](tests/conformance/README.md). Run `z3 -smt2 verification/rgb-layout.smt2` for the abstract layout model. The host verification workflow and `node examples/synthetic-vision.mjs` are host-only reference checks, not neural inference. Native actor integration, nine-backend qualification, device fences and physical memory bounds remain pending.
