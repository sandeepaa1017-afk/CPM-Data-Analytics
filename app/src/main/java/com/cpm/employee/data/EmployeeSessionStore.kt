package com.cpm.employee.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.IOException
import java.nio.charset.StandardCharsets
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONException
import org.json.JSONObject

class EmployeeSessionStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(
        PREFERENCES_NAME,
        Context.MODE_PRIVATE
    )

    @Synchronized
    fun save(session: EmployeeSession) {
        try {
            val payload = JSONObject()
                .put("accessToken", session.accessToken)
                .put("employeeId", session.employeeId.orEmpty())
                .put("username", session.username)
                .put("name", session.name)
                .toString()
                .toByteArray(StandardCharsets.UTF_8)
            val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, secretKey())
            val encrypted = cipher.doFinal(payload)
            val saved = preferences.edit()
                .putString(IV_KEY, Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .putString(
                    SESSION_KEY,
                    Base64.encodeToString(encrypted, Base64.NO_WRAP)
                )
                .commit()
            if (!saved) throw IOException("Could not securely save the sign-in session.")
        } catch (error: GeneralSecurityException) {
            throw IOException("Could not securely save the sign-in session.", error)
        }
    }

    @Synchronized
    fun load(): EmployeeSession? {
        val ivValue = preferences.getString(IV_KEY, null)
        val encryptedValue = preferences.getString(SESSION_KEY, null)
        if (ivValue == null && encryptedValue == null) return null
        if (ivValue.isNullOrBlank() || encryptedValue.isNullOrBlank()) {
            throw IOException("The saved sign-in session is incomplete. Please sign in again.")
        }

        try {
            val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
            cipher.init(
                Cipher.DECRYPT_MODE,
                secretKey(),
                GCMParameterSpec(
                    GCM_TAG_LENGTH_BITS,
                    Base64.decode(ivValue, Base64.NO_WRAP)
                )
            )
            val payload = cipher.doFinal(Base64.decode(encryptedValue, Base64.NO_WRAP))
            val saved = JSONObject(String(payload, StandardCharsets.UTF_8))
            val session = EmployeeSession(
                accessToken = saved.getString("accessToken"),
                employeeId = saved.getString("employeeId"),
                username = saved.getString("username"),
                role = "employee",
                name = saved.getString("name")
            )
            if (
                session.accessToken.isBlank() ||
                session.username.isBlank() ||
                session.employeeId.isNullOrBlank()
            ) {
                throw IOException("The saved sign-in session is invalid. Please sign in again.")
            }
            if (session.accessToken.isExpired()) {
                throw IOException("Your saved sign-in has expired. Please sign in again.")
            }
            return session
        } catch (error: GeneralSecurityException) {
            throw IOException("The saved sign-in could not be restored. Please sign in again.", error)
        } catch (error: IllegalArgumentException) {
            throw IOException("The saved sign-in could not be restored. Please sign in again.", error)
        } catch (error: JSONException) {
            throw IOException("The saved sign-in is invalid. Please sign in again.", error)
        }
    }

    fun clear() {
        preferences.edit().clear().apply()
    }

    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE)
        keyStore.load(null)
        val existingKey = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existingKey != null) return existingKey

        val keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEY_STORE
        )
        keyGenerator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return keyGenerator.generateKey()
    }

    private fun String.isExpired(): Boolean {
        val tokenParts = split('.')
        if (tokenParts.size != 3) {
            throw IOException("The saved sign-in token is invalid. Please sign in again.")
        }
        val claims = try {
            JSONObject(
                String(
                    Base64.decode(
                        tokenParts[1],
                        Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP
                    ),
                    StandardCharsets.UTF_8
                )
            )
        } catch (error: IllegalArgumentException) {
            throw IOException("The saved sign-in token is invalid. Please sign in again.", error)
        } catch (error: JSONException) {
            throw IOException("The saved sign-in token is invalid. Please sign in again.", error)
        }
        val expiresAt = claims.optLong("exp", 0L)
        if (expiresAt <= 0L) {
            throw IOException("The saved sign-in token is invalid. Please sign in again.")
        }
        return expiresAt <= System.currentTimeMillis() / 1000L
    }

    private companion object {
        const val PREFERENCES_NAME = "cpm_employee_session"
        const val IV_KEY = "session_iv"
        const val SESSION_KEY = "encrypted_session"
        const val KEY_ALIAS = "cpm_employee_session_key"
        const val ANDROID_KEY_STORE = "AndroidKeyStore"
        const val CIPHER_TRANSFORMATION = "AES/GCM/NoPadding"
        const val GCM_TAG_LENGTH_BITS = 128
    }
}
