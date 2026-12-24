# 参考图输入组件

用于图片工作流的可选图片输入。每张图片带一条用途说明，按列表顺序传给模型适配器。参见 [Pages 操作规范](https://febfrost.github.io/local-ai-knowledge/#flow-references) 和 [通用组件验收](https://febfrost.github.io/local-ai-knowledge/#component-reference-input)。

## 接到画室

将 [脚本](reference-input.js) 和 [样式](reference-input.css) 作为同源静态资源提供。每个画室页面挂载一次，使用独立的草稿键。下例假设宿主已有返回 JSON 的 request、显示错误的 notify 和已校验的参数 values。

~~~html
<link rel="stylesheet" href="reference-input.css">
<section id="references"></section>
<script src="reference-input.js"></script>
~~~

~~~js
const refs = createReferenceInput(
  document.querySelector('#references'), request, notify,
  'studio.moss.references.v1', 10
);

async function generate(values) {
  const references = refs.get();
  if (references === null) return;
  return request('/render', { ...values, references });
}

function restore(meta) {
  refs.set(meta.references ?? []);
}
~~~

- 最后一个参数是当前适配器支持的张数。单图传 1，纯文生图可不挂载。切换模型或卸载页面组件前调用 refs.destroy()，解除粘贴监听。页面级粘贴只接收图片文件，普通文本仍交给编辑器。
- get() 返回当前顺序的独立副本。空数组表示纯文本。上传中、超限或已知文件缺失时返回 null，调用方应停止提交。set() 以历史记录替换草稿，较早的上传即使随后完成也不能改写这次选择。
- 参考图草稿在浏览器里仅保存文件标识与说明。移除不会删除服务端文件。客户端默认单文件上限 20 MB，说明上限 300 字。接入其他限制时同步修改前后端提示和校验。

## 宿主接口

| 请求 | 约定 |
| --- | --- |
| POST /ref | request('/ref', {data}) 发送不含前缀的 Base64。返回 {"file":"book.png","label":""}。上传失败时 request 应抛出错误。 |
| GET /ref?file=book.png | 返回对应图片。文件标识由服务端分配，并限制在当前画室的输入目录内。 |
| POST /render | 接收原始提示词、参数和有序 references。校验文件、数量和适配器能力后再排队。 |
| GET /meta?name=… | 返回选中成图的原始参数和 references。调用 restore 前核对当前选择。 |

~~~json
{
  "positive": "黄昏的阅览室，桌上放着教材。",
  "references": [
    {"file": "book.png", "label": "桌上的教材，只参考封面配色"},
    {"file": "sun.png", "label": "窗外的黄昏，参考光线和色温"}
  ]
}
~~~

## 模型适配

服务端负责检查请求来源、文件大小、实际解码尺寸和文件标识。使用本机 MOSS 画室时，文件保存在 ComfyUI 基准目录的 input/refs 下。每张图建立一个 LoadImage 节点，按顺序连接 TextEncodeMOSSImageEdit 的 images.image_0、images.image_1 等输入。说明以 Picture 1、Picture 2 等顺序放入模型提示词。本例不接参考图 VAE，视觉信息由 Qwen3.5 编码。没有图片时保留 CLIPTextEncode。

同时更新可视化节点图和 API 请求，把原始 positive 与 references 存进 PNG 的 studio_refs。复现时还需提供对应输入文件。仓库中的 Anima CLI 仍只支持文生图，组件本身不提供上传服务或推理节点。

## 验收

先传教材和夕阳两图，填入上例说明，再将夕阳上移。检查缩略图、用途和节点顺序一致。生成后清空编辑区，从历史载入并核对原顺序。再载入一张无图记录，确认旧参考图已清空。最后检查超限、文件丢失、上传时切换历史图和纯文本提交。
