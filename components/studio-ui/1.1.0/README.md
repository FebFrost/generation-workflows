# Studio UI 1.1.0 · 图片预览 1.2.0

本次升级从 Studio UI 1.0.0 开始。保留提示词 1.1.0 与操作栏 1.0.0。

## 操作说明

- 刷新时预览留空，种子清空。编辑区继续保留既有草稿、分组和收藏。首轮历史列表加载完成后，新的生成结果可以自动显示。浏览旧图和放大查看时保留当前选择。
- 「加载上次」读取历史列表最新一张图及其正面、负面提示词。单框画室只恢复画面描述。不会恢复种子或改动当前尺寸、采样器、参考图和 LoRA。要复现具体结果，选中图片后点「载入参数」。仍可手动填写种子。
- 「打开文件夹」定位画室输出目录。已选中图片时，原工具栏仍定位源文件。前端刷新即可使用。旧服务进程在有历史时通过定位最新图片打开目录。如果图库为空，需重新启动画室服务以加载新版目录处理逻辑。
- 预览、放大视图或历史缩略图上右键点「保存原图」，复用原图导出器。文件名取右键目标的标签和时间，保留 PNG 原始字节与元信息。Shift + 右键保留浏览器原生菜单，其另存为文件名由浏览器决定。
- 放大时轻点图外空白关闭。按实际缩放和平移后的图片边界判断。点击图片、拖动、双击缩放和双指操作不应误关。

## 适配约定

需要原有的历史列表、查看器和 1.0.0 版导出器。GET /state 按新到旧返回 files，GET /meta?name= 返回当前图片的 positive、可选 negative 和参数，GET /image?name= 返回原始 PNG。POST /folder 在 folderOnly 为 true 时只打开服务自身的输出目录，不接受客户端指定路径。原有 Host、Origin 与文件名验证沿用各画室实现。

<a id="switch"></a>
## 版本切换与回滚

以下 PowerShell 示例从本目录执行。需要 Python 3.10+、Node、Playwright 和 Chrome。将示例路径换成本机的画室目录和任意测试 PNG。候选目录与备份保存在仓库之外，每套画室单独保留。安装前不要把本机的备份或发布目录提交到 Git。

~~~powershell
$studio = 'D:\ExampleStudio\studio'
$sample = 'D:\Tests\sample.png'
$batch = 'D:\StudioReleases\1.1.0\candidates'
$release = Join-Path $batch 'Anima'
$backup = 'D:\StudioReleases\1.1.0\backups\Anima'
python build.py $studio $release
node check.cjs $batch $sample
~~~

测试通过且目录与目标画室匹配后再安装。安装器检查待替换文件及候选副本的 SHA-256，已有同名备份时拒绝覆盖。verify.py 在临时副本里验证回退和重装，不改变在线版本。

~~~powershell
python install.py $studio $release $backup
python verify.py $studio $release $backup
~~~

需要回到 1.0.0 时，使用本次的 1.1.0 安装器及原配备份。

~~~powershell
python install.py $studio $release $backup --rollback
~~~

再次升级时沿用候选目录并指定新的备份路径。切换后刷新页面，重启对应画室服务使后端改动生效。遇到本地文件哈希变化，先比较差异，避免覆盖独立修改。若需继续回退到首次接入前的版本，再使用 1.0.0 安装器和对应备份逐级回退。

## 验证范围

六套画室均已验证刷新留空、加载上次、显式载入种子、右键保存、空白关闭及副本回滚。Anima 的两个服务端口分别验证。实机浏览器测试读取已有历史图片，预览与放大导出的 PNG 逐字节一致。自动化测试拦截文件夹调用以免弹出系统窗口，另用替身验证服务端的目录参数。无图、生成新图、目录记忆和重名文件使用隔离测试数据。
