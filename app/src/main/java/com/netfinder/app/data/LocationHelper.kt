package com.netfinder.app.data

import android.annotation.SuppressLint
import android.content.Context
import android.location.Geocoder
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.tasks.await
import java.util.Locale

data class UserLocation(
    val latitude: Double,
    val longitude: Double,
    val areaKey: String,
    val locationName: String,
    val accuracyMeters: Float
)

class LocationHelper(private val context: Context) {
    private val fusedClient: FusedLocationProviderClient =
        LocationServices.getFusedLocationProviderClient(context)

    /**
     * Requirement 2: Proper & Accurate Location Selection
     * Uses FusedLocationProviderClient with Priority.PRIORITY_HIGH_ACCURACY to capture precise GPS
     * and reverse-geocodes to get a readable area/place name using Android Geocoder.
     */
    @SuppressLint("MissingPermission")
    suspend fun getCurrentAccurateLocation(): UserLocation? {
        return try {
            val location = fusedClient.getCurrentLocation(
                Priority.PRIORITY_HIGH_ACCURACY,
                null
            ).await() ?: return null

            val lat = location.latitude
            val lon = location.longitude
            val areaKey = String.format(Locale.US, "%.2f_%.2f", lat, lon)

            val locationName = try {
                val geocoder = Geocoder(context, Locale.getDefault())
                val addresses = geocoder.getFromLocation(lat, lon, 1)
                val addr = addresses?.firstOrNull()
                val locality = addr?.subLocality ?: addr?.locality ?: addr?.subAdminArea ?: "Local Area"
                val city = addr?.adminArea ?: addr?.countryName ?: ""
                "$locality, $city".trim().removeSuffix(",")
            } catch (e: Exception) {
                "Area ($areaKey)"
            }

            UserLocation(
                latitude = lat,
                longitude = lon,
                areaKey = areaKey,
                locationName = locationName,
                accuracyMeters = location.accuracy
            )
        } catch (e: Exception) {
            null
        }
    }
}
