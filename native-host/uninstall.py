import os
import sys
import winreg

def main():
    print("=" * 60)
    print("  在 Edge 中打开 - Native Messaging 宿主卸载向导")
    print("=" * 60)
    print()

    current_dir = os.path.dirname(os.path.abspath(__file__))
    manifest_path = os.path.join(current_dir, "com.openinedge.nativehost.json")

    print("[1/2] 正在清理注册表项...")
    try:
        winreg.DeleteKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Google\Chrome\NativeMessagingHosts\com.openinedge.nativehost"
        )
        print("      ✅ 注册表项已成功删除！")
    except FileNotFoundError:
        print("      ℹ️ 注册表中未找到该项（可能已被删除）。")
    except Exception as e:
        print(f"      ❌ 注册表清理失败: {e}")

    print("\n[2/2] 正在清理配置文件...")
    if os.path.exists(manifest_path):
        try:
            os.remove(manifest_path)
            print("      ✅ com.openinedge.nativehost.json 已删除！")
        except Exception as e:
            print(f"      ❌ 文件删除失败: {e}")
    else:
        print("      ℹ️ 配置文件不存在，无需清理。")

    print("\n" + "=" * 60)
    print("  已完成卸载与清理。")
    print("=" * 60)
    print()
    input("按回车键退出...")

if __name__ == "__main__":
    main()
