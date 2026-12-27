# Studio UI 1.2.0 · 按需帮助

每次写注释、灰字、占位符或其他提示前，先读[项目说明规范](https://febfrost.github.io/local-ai-knowledge/ui-copy.html)。提交前按规范复查实际页面和代码差异。

## 哪些信息放在哪里

- 预览为空时只保留“加载上次”和“打开文件夹”两个操作。
- 快捷键、参考图限制、重绘幅度、CFG 和保存元信息的解释按需显示。鼠标悬停、键盘聚焦、点按均可打开，Esc 或点击外部收起。
- 缺失文件、超出限制和上传失败直接显示在参考图区域。重试时清除旧错误。短暂的成功消息会自动收起。
- 模型状态、队列、已选数量和实际参数保留在原位置。

## 从 1.1.0 升级

每个画室独立构建和备份。此版更新 index.html、style.css、app.js、reference-input.js。使用新目录，避免覆盖以前的备份。下例沿用[版本切换说明](../1.1.0/#switch)里的工具和变量约定。

~~~powershell
$batch = 'D:\StudioReleases\1.2.0\candidates'
$release = Join-Path $batch 'Anima'
$backup = 'D:\StudioReleases\1.2.0\backups\Anima'
python build.py $studio $release
node audit.cjs $batch
node ../1.1.0/check.cjs $batch $sample
~~~

通过后安装并在副本上验证回滚和重装。前端更新后刷新页面。

~~~powershell
python install.py $studio $release $backup
python verify.py $studio $release $backup
~~~

回到 1.1.0 时执行以下命令。

~~~powershell
python install.py $studio $release $backup --rollback
~~~

## 复查项目

audit.cjs 使用隔离浏览器和模拟接口，覆盖桌面、触屏、键盘、文件丢失和超限后重试。它检查已知的常驻文案、帮助入口和窄屏溢出。新增说明仍需人工判断是否必要，特别检查首次进入、参数变化、操作失败和恢复后的画面。
