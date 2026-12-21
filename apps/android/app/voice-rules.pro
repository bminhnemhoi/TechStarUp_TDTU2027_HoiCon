# The local Vietnamese recognizer resolves native methods by name via JNA.
-keep class org.vosk.** { *; }
-keep class com.sun.jna.** { *; }
# JNA also ships desktop window-handle helpers. Only Native$AWT uses these
# types, which Android does not provide. Vosk uses JNA's C interface only.
-dontwarn java.awt.Component
-dontwarn java.awt.GraphicsEnvironment
-dontwarn java.awt.HeadlessException
-dontwarn java.awt.Window
