# 提交 YEEZY 插件

## 1. 准备一个可以独立安装的包

每个包使用唯一的短横线小写名称，例如 `field-notes`。该名称只是示例。请避开内置名称 `coding`、`docs`、`reviewer` 和 `open-computer-use`。

```text
plugins/field-notes/
├── .yeezy-plugin/
│   └── plugin.json
├── README.md
└── skills/
    └── decisions/
        └── SKILL.md
```

在 `.yeezy-plugin/plugin.json` 中声明名称、版本和简介。更新插件时递增版本。

```json
{
  "name": "field-notes",
  "version": "1.0.0",
  "description": "Extract decisions from meeting notes."
}
```

每个 Skill 的 `SKILL.md` 应包含名称、简介和实际指令。例如下面的 Skill 只读取用户提供的内容。

```markdown
---
name: decisions
description: List decisions explicitly recorded in meeting notes.
---
Read the supplied notes and list each decision with its supporting sentence.
```

包内的 README 请说明用途、安装方法、示例输入、预期结果、外部依赖及访问的数据。只提交有权公开的文件。请勿提交凭证、私有项目文件、个人数据、符号链接或依赖目录。

## 2. 登记到市场

在根目录 [`.yeezy-plugin/marketplace.json`](.yeezy-plugin/marketplace.json) 的 `plugins` 数组中添加一项。

```json
{ "name": "field-notes", "source": "./plugins/field-notes" }
```

此市场收录仓库内的完整插件包，以便在一次评审中同时检查目录和实际安装内容。插件名、目录名与包清单中的名称必须一致。如果目录条目也写了 `version`，它应与包清单一致。

## 3. 本地验证

使用 Node.js 24 和可在命令行运行的 YEEZY。CI 当前使用 `@yeezy-ai/cli@0.10.31`。在仓库根目录执行以下命令。

```sh
node scripts/validate.mjs
node --test tests/marketplace.test.mjs
```

第一条命令检查目录与各插件清单，把 CLI 警告视为失败，在临时工作区登记市场、试装并确认启用状态。对于声明了 Skill 的包，还会比对文件和实际加载结果。第二条命令使用临时样本测试校验器。两者均无需 API 密钥。

只排查一个包时可以运行 `yeezy plugin validate ./plugins/field-notes --json`。在根目录运行 `yeezy plugin validate .` 只校验市场清单。

## 4. 提交 Pull Request

从新分支提交插件和目录变更，附上本地检查结果及可复现的使用步骤。纯文档型 Skill 可以提供输入和预期输出。包含脚本、Hook 或 MCP 服务时，请补充针对实际行为的测试，说明网络、文件访问、凭证需求和失败时的行为。

[自动检查](.github/workflows/validate.yml)在 Pull Request 和推送到 `main` 时运行。试装流程不启动模型会话，不调用插件工具或 MCP 服务。维护者合并前还需检查行为和权限，尤其是外部命令、依赖和敏感数据的去向。
