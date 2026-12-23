"""Render a paired ComfyUI workflow using the Python standard library."""
import argparse
import json
import secrets
import time
from pathlib import Path
from urllib.request import build_opener, ProxyHandler

HTTP = build_opener(ProxyHandler({}))


def prepare(folder, values):
    def read(name):
        return json.loads((folder / (name + ".json")).read_text(encoding="utf-8"))

    api, graph, mapping = map(read, ("api", "graph", "bindings"))
    nodes = {str(n["id"]): n for n in graph["nodes"]}
    fields = mapping["fields"]
    unknown = values.keys() - fields.keys()
    if unknown:
        raise ValueError(f"Unknown fields: {unknown}")
    for key, (ident, name, index) in fields.items():
        inputs = api[ident]["inputs"]
        widgets = nodes[ident]["widgets_values"]
        if inputs[name] != widgets[index]:
            raise ValueError(f"Template mismatch: {key}")
        if key in values:
            inputs[name] = widgets[index] = values[key]
        if key == "seed" and nodes[ident]["type"] == "KSampler":
            widgets[index + 1] = "fixed"
    return {"prompt": api, "extra_data": {"extra_pnginfo": {"workflow": graph}}}, mapping["output"]


def render(port, data, output, timeout):
    def request(path, payload=None):
        body = None if payload is None else json.dumps(payload).encode()
        with HTTP.open(f"http://127.0.0.1:{port}/{path}", body, timeout=30) as response:
            return json.load(response)

    job = request("prompt", data)["prompt_id"]
    print("prompt_id", job, flush=True)
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        item = request("history/" + job).get(job)
        if item:
            if item["status"]["status_str"] != "success":
                raise RuntimeError(item["status"]["messages"])
            return item["outputs"][output]["images"]
        time.sleep(0.5)
    raise TimeoutError(f"Check ComfyUI queue for {job} before retrying")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--workflow", type=Path, default=Path(__file__).resolve().parents[1] / "workflows/anima")
    parser.add_argument("--port", type=int, default=8188)
    parser.add_argument("--timeout", type=int, default=600)
    parser.add_argument("--check", action="store_true")
    for name, dtype in dict(positive=str, negative=str, seed=int, width=int, height=int, steps=int, cfg=float).items():
        parser.add_argument("--" + name, type=dtype)
    args = parser.parse_args()
    values = {k: v for k, v in vars(args).items() if k not in ("workflow", "port", "timeout", "check") and v is not None}
    values.setdefault("seed", secrets.randbits(48))
    for key in ("width", "height"):
        if key in values and (values[key] < 64 or values[key] % 8):
            parser.error(f"{key} must be >= 64 and divisible by 8")
    data, output = prepare(args.workflow, values)
    print("seed", values["seed"])
    if not args.check:
        for image in render(args.port, data, output, args.timeout):
            print(image["type"], image["subfolder"], image["filename"])
