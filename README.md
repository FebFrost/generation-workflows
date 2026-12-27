# Generation Workflows

可导入、可执行的生成工作流。首个示例是 **Anima Turbo v1.2 文生图**，默认生成海边灯塔的水彩风景。推理在本机 ComfyUI 完成。

[搭建笔记与 Windows 实测](https://febfrost.github.io/local-ai-knowledge/#anima-win) · [可视化节点图](workflows/anima/graph.json) · [模型与 SHA-256](workflows/anima/model-manifest.json)

## 六套画室的公共组件

[公共源码与共用方式](components/studio-ui/) · [Studio UI 1.2.0 安装、验证和回滚](components/studio-ui/1.2.0/) · [项目说明规范](https://febfrost.github.io/local-ai-knowledge/ui-copy.html)

Anima、Qwen 2.1、Z-Image Turbo、JANKU、Krea 2 和 MOSS 共用版本化组件。构建器针对各自已有的画室生成安装副本，各画室独立运行和切换版本。下文的 Anima 工作流模板和命令行示例可单独使用。

## 使用节点编辑器

1. 启动支持 Anima 的 ComfyUI。按清单下载主模型、Qwen3 编码器和 Qwen Image VAE，放入对应模型目录或已配置的共享目录。Windows 可用 `Get-FileHash 文件路径 -Algorithm SHA256` 核对。
2. 将下载的 graph.json 拖入编辑器，检查三个加载器中的文件名，点击运行。无需自定义节点。
3. 默认 512×512、8 步、Euler / Simple、CFG 1，结果保存到输出目录的 Anima 子目录。CFG 1 会跳过负向条件，可改为 1.5。显存允许时可试 1024×1024。

## 使用命令行

在仓库根目录运行，客户端仅用 Python 3.10+ 标准库。默认连接本机 8188，端口按实际实例调整。首条命令只检查模板，不提交任务。

~~~powershell
python adapters/comfyui.py --check
python adapters/comfyui.py --port 8199 --seed 57923339229455
python adapters/comfyui.py --port 8199 --width 1024 --height 1024 --seed 57923339229455
python adapters/comfyui.py --port 8199 --positive "watercolor, lighthouse, sunrise, ocean" --negative "text, watermark" --cfg 1.5 --steps 8
~~~

省略种子会随机生成。脚本打印种子、任务 ID 与保存位置，默认等待 600 秒。超时后先检查队列，服务端任务可能仍在运行。保留 PNG 元数据时，可将图片拖回编辑器还原本次参数。分享图片前注意其中可能包含提示词。

## 参考图输入

新画室统一使用[参考图组件](components/reference-input/)，支持多图、逐图说明、排序与历史回填。[图片工作流规范](https://febfrost.github.io/local-ai-knowledge/#flow-references)说明不同模型如何处理图片。当前 Anima 模板与命令行仅接受文生图参数。

## 如何扩展

- [api.json](workflows/anima/api.json) 负责执行，[graph.json](workflows/anima/graph.json) 负责原生编辑。修改节点时同步更新两份模板。
- [bindings.json](workflows/anima/bindings.json) 将字段映射到节点 ID、API 输入名和可视化控件下标，output 指向保存节点。新增兼容图可传入 --workflow 目录。
- [ComfyUI 适配器](adapters/comfyui.py) 负责填参、提交与查询。未来接入 Krea、MiniMax 时可复用提示词、画幅等字段，另行实现服务端接口。当前仅提供本机 ComfyUI 适配器。

仓库不含模型、密钥、用户图片或 Mac 画室扩展。模型使用条件见 [Anima 官方模型页](https://huggingface.co/circlestone-labs/Anima)。

## Anima LoRA 试画

[安装两款 Anima 风格权重并启动试画页](components/lora-loader/)。支持 AniFrame v2.0 与 sekali_p v2-nor，按需启用，保留基础工作流。独立页面默认连接本机 8199，监听 18200。
