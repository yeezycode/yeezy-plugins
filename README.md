# YEEZY Plugins

[![Marketplace](https://github.com/yeezycode/yeezy-plugins/actions/workflows/validate.yml/badge.svg)](https://github.com/yeezycode/yeezy-plugins/actions/workflows/validate.yml)

[YEEZY](https://yeagent.bond/) 的社区插件市场。当前[目录](.yeezy-plugin/marketplace.json)为空。内置插件随 YEEZY 提供，无需从此处安装。

## 添加市场

在已安装 YEEZY 的终端里运行以下命令。

```sh
yeezy plugin marketplace add yeezycode/yeezy-plugins
yeezy plugin marketplace list
```

添加市场只登记目录，不会自动安装插件。以后可以用以下命令刷新目录。

```sh
yeezy plugin marketplace update yeezy-plugins
```

有插件上架后，把下方的 `<name>` 换成目录中的插件名。安装前请先查看插件内容、所需权限和外部依赖。

```sh
yeezy plugin install <name>@yeezy-plugins
yeezy plugin list
```

刷新目录不会升级已安装的插件。需要升级时，运行 `yeezy plugin update <name>@yeezy-plugins`。

## 发布插件

请阅读[贡献指南](CONTRIBUTING.md)，把插件包和对应的目录条目放在同一个 Pull Request 中。GitHub Actions 会检查目录、逐包验证并在临时目录中试装。带有 Skill 的插件还会核对安装后能否发现每个 Skill。

自动检查不验证插件业务效果或安全性。合并前仍需审查代码、指令和数据访问范围。
