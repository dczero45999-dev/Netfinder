package com.netfinder.app.data

import android.os.Build

object DeviceHelper {
    /**
     * Requirement 1: Automatic Device Model Detection
     * Automatically reads the phone's manufacturer and model using Android Build.MANUFACTURER and Build.MODEL
     */
    fun getDeviceModel(): String {
        val manufacturer = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        val model = Build.MODEL
        return if (model.startsWith(manufacturer, ignoreCase = true)) {
            model
        } else {
            "$manufacturer $model"
        }
    }
}
