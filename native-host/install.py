import os
import sys
import json
import winreg

def main():
    print("=" * 60)
    print("  在 Edge 中打开 - Native Messaging 宿主一键安装向导")
    print("=" * 60)
    print()

    current_dir = os.path.dirname(os.path.abspath(__file__))
    bat_path = os.path.join(current_dir, "open_in_edge.bat")
    manifest_path = os.path.join(current_dir, "com.openinedge.nativehost.json")

    print("[提示] 请在 Chrome 浏览器中打开: chrome://extensions/")
    print("      在「在 Edge 中打开 (Open in Edge)」卡片上复制 32 位的【扩展 ID】")
    print("      (例如: abcdefghijklmnopqrstuvwxyz123456)")
    print()

    ext_id = ""
    while not ext_id:
        try:
            ext_id = input("请输入扩展 ID 并按回车: ").strip()
        except EOFError:
            break
        if not ext_id:
            print("❌ 扩展 ID 不能为空，请重新输入！\n")

    # Construct Manifest dictionary
    manifest_data = {
        "name": "com.openinedge.nativehost",
        "description": "Open in Microsoft Edge Native Messaging Host",
        "path": bat_path,
        "type": "stdio",
        "allowed_origins": [
            f"chrome-extension://{ext_id}/"
        ]
    }

    print("\n[1/2] 正在生成配置文件: com.openinedge.nativehost.json ...")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest_data, f, indent=2, ensure_ascii=False)
    print("      ✅ 配置文件已生成！")

    print("\n[2/2] 正在注册到 Windows 注册表 (HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts)...")
    try:
        reg_key = winreg.CreateKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Google\Chrome\NativeMessagingHosts\com.openinedge.nativehost"
        )
        winreg.SetValue(reg_key, "", winreg.REG_SZ, manifest_path)
        winreg.CloseKey(reg_key)
        print("      ✅ 注册表项已成功写入！")
        print("\n" + "=" * 60)
        print("  🎉 安装成功！Native Messaging 宿主已就绪。")
        print("  现在您可以在 Chrome 扩展「选项」设置页面中开启「Native Host 模式」。")
        print("=" * 60)
    except Exception as e:
        print(f"      ❌ 注册表写入失败: {e}")

    print()
    input("按回车键退出安装向导...")

if __name__ == "__main__":
    main()
