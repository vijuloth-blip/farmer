package com.smartkrishi.app.ui.navigation

import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.BuildConfig
import com.smartkrishi.app.data.local.SecurePrefs
import com.smartkrishi.app.data.model.LoginRequest
import com.smartkrishi.app.data.remote.RetrofitClient
import com.smartkrishi.app.ui.theme.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import com.google.gson.JsonParser

/** Render the app shell from the signed token claim, then validate it in the background. */
@Composable
internal fun SessionGate(content: @Composable (Portal, () -> Unit) -> Unit) {
    val context = LocalContext.current.applicationContext
    val prefs = remember(context) { runCatching { SecurePrefs(context) }.getOrNull() }
    if (prefs == null) {
        Text("Secure sign-in storage is unavailable. Reopen the app or contact support.",
            modifier = Modifier.padding(24.dp))
        return
    }
    val scope = rememberCoroutineScope()
    val initialRole = remember(prefs) { prefs.jwtToken?.let(::portalFromToken) }
    var portal by remember { mutableStateOf(initialRole) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var needsPasswordChange by remember { mutableStateOf(false) }

    val api = remember(prefs, scope) {
        RetrofitClient.create(prefs) {
            scope.launch {
                if (prefs.jwtToken == null) {
                    portal = null
                    message = "Session expired. Sign in again."
                }
            }
        }
    }
    val signOut: () -> Unit = {
        prefs.clearSession()
        portal = null
        message = null
        needsPasswordChange = false
    }

    LaunchedEffect(api) {
        val token = prefs.jwtToken ?: return@LaunchedEffect
        val claimed = portalFromToken(token)
        if (claimed == null) {
            prefs.clearSession()
            portal = null
            message = "Saved sign-in expired. Sign in again."
            return@LaunchedEffect
        }
        portal = claimed
        try {
            // The shell and its navigation are already visible. One aggregated call checks
            // revocation and hydrates the initial account summary in the background.
            val result = api.bootstrap()
            val serverRole = result.body()?.data?.get("role") as? String
            if ((result.isSuccessful && result.body()?.success == true && Portal.forRole(serverRole) != claimed) ||
                responseExpired(result.code())) {
                if (prefs.jwtToken == token) prefs.clearSession()
                portal = null
                message = "Session expired or portal access changed. Sign in again."
            } else if (!result.isSuccessful || result.body()?.success != true) {
                if (portal == claimed) message = "Offline mode: showing the app while the server reconnects."
            }
        } catch (ex: CancellationException) {
            throw ex
        } catch (_: Exception) {
            // A Render/Neon cold start should not hide an otherwise valid cached app shell.
            if (portal == claimed) message = "Offline mode: showing the app while the server reconnects."
        }
    }

    val signedIn = portal
    if (signedIn != null) {
        key(signedIn) { content(signedIn, signOut) }
        return
    }

    SignInForm(
        busy = busy,
        error = message,
        needsPasswordChange = needsPasswordChange,
        onPortalChanged = { needsPasswordChange = false; message = null },
        onRegister = {
            val url = BuildConfig.API_BASE_URL.substringBefore("/api/v1/") + "/#registration"
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { context.startActivity(intent) }.onFailure { message = "Open registration in a browser." }
        },
        onSubmit = { chosen, identifier, password, newPassword ->
            if (!busy) {
                busy = true
                message = null
                scope.launch {
                    try {
                        prefs.clearSession()
                        val request = LoginRequest(identifier.trim(), password, newPassword)
                        val response = when (chosen) {
                            Portal.FARMER -> api.farmerLogin(request)
                            Portal.EMPLOYEE -> api.employeeLogin(request)
                            Portal.ADMIN -> api.adminLogin(request)
                        }
                        val result = response.body()
                        val data = result?.data
                        when {
                            data?.forcePasswordChange == true && data.token.isNullOrBlank() -> {
                                needsPasswordChange = true
                                message = "Choose a new password of at least 12 characters to finish employee setup."
                            }
                            !response.isSuccessful || result?.success != true -> {
                                message = when (response.code()) {
                                    401 -> "Check your email or account ID and password."
                                    403 -> accessAdvice(response.errorBody()?.string())
                                    423 -> "Account temporarily locked. Try again later."
                                    else -> "Sign-in is unavailable. Check the server and try again."
                                }
                            }
                            data?.token.isNullOrBlank() -> message = "The server did not confirm a session."
                            Portal.forRole(data?.role) != chosen -> message = "This account is assigned to a different portal."
                            else -> {
                                prefs.jwtToken = data?.token
                                prefs.activeRole = data?.role.orEmpty()
                                portal = chosen
                                needsPasswordChange = false
                                message = null
                            }
                        }
                    } catch (ex: CancellationException) {
                        throw ex
                    } catch (_: Exception) {
                        prefs.clearSession()
                        message = "Could not connect to the Smart Krishi server. Try again when the connection is available."
                    } finally {
                        busy = false
                    }
                }
            }
        }
    )
}

private fun responseExpired(status: Int): Boolean = status == 401 || status == 403

private fun portalFromToken(token: String): Portal? = runCatching {
    val payload = token.split('.').getOrNull(1) ?: return null
    val bytes = Base64.decode(payload, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    val claims = JsonParser.parseString(String(bytes, Charsets.UTF_8)).asJsonObject
    if (claims.get("exp")?.asLong?.let { it > System.currentTimeMillis() / 1000 } != true) null
    else Portal.forRole(claims.get("role")?.asString)
}.getOrNull()

internal fun accessAdvice(json: String?): String {
    val result = runCatching { JsonParser.parseString(json.orEmpty()).asJsonObject }.getOrNull()
    val reason = runCatching {
        result?.getAsJsonArray("errors")?.firstOrNull()?.asString?.takeIf(String::isNotBlank)
            ?: result?.get("message")?.asString
    }.getOrNull()
    return when (reason) {
        "TEMP_PASSWORD_EXPIRED", "Temporary password expired; request Admin reset" ->
            "Temporary password expired. Request an authorized password reset."
        "PASSWORD_CHANGE_REQUIRED", "Contact your administrator to change your password" ->
            "Contact your administrator to complete the required password change."
        "PORTAL_MISMATCH", "Admin privileges required", "Employee role required", "Farmer role required" ->
            "Select your assigned portal or ask an administrator to verify access."
        else -> "Access denied. Contact support without sharing your password."
    }
}

@Composable
private fun SignInForm(
    busy: Boolean,
    error: String?,
    needsPasswordChange: Boolean,
    onPortalChanged: () -> Unit,
    onRegister: () -> Unit,
    onSubmit: (Portal, String, String, String) -> Unit
) {
    var chosen by remember { mutableStateOf(Portal.FARMER) }
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var validation by remember { mutableStateOf<String?>(null) }
    Scaffold { insets ->
        Column(
            modifier = Modifier.fillMaxSize().padding(insets).imePadding()
                .verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(Modifier.fillMaxWidth().background(
                Brush.linearGradient(listOf(SlateGreen, EmeraldInk)), RoundedCornerShape(24.dp)
            ).padding(20.dp)) {
                Text("SMART KRISHI   /   ಸ್ಮಾರ್ಟ್ ಕೃಷಿ", color = AmberSoft, fontSize = 13.sp)
                Spacer(Modifier.height(16.dp))
                Text(chosen.title + " Sign In", fontFamily = FontFamily.Serif, fontSize = 28.sp, color = CrispWhite)
                Spacer(Modifier.height(8.dp))
                Box(Modifier.width(48.dp).height(3.dp).background(GoldAccent))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Portal.entries.forEach { choice ->
                    FilterChip(
                        modifier = Modifier.weight(1f), selected = chosen == choice, enabled = !busy,
                        onClick = {
                            if (chosen != choice) {
                                chosen = choice
                                identifier = ""; password = ""; newPassword = ""; confirmPassword = ""
                                validation = null; onPortalChanged()
                            }
                        },
                        label = { Text(choice.title, fontSize = 13.sp) }
                    )
                }
            }
            OutlinedTextField(
                value = identifier, onValueChange = { identifier = it },
                modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                label = { Text("Email or account ID") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
            )
            OutlinedTextField(
                value = password, onValueChange = { password = it },
                modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                label = { Text("Password") }, visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
            )
            if (needsPasswordChange) {
                OutlinedTextField(
                    value = newPassword, onValueChange = { newPassword = it },
                    modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                    label = { Text("New password (12 characters minimum)") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
                )
                OutlinedTextField(
                    value = confirmPassword, onValueChange = { confirmPassword = it },
                    modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                    label = { Text("Confirm new password") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
                )
            }
            validation?.let { Text(it, color = AlertRed) }
            error?.let { Text(it, color = AlertRed) }
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            Button(
                onClick = {
                    validation = when {
                        identifier.isBlank() || password.isBlank() -> "Enter your email or account ID and password."
                        needsPasswordChange && newPassword.length < 12 -> "Use a new password with at least 12 characters."
                        needsPasswordChange && newPassword != confirmPassword -> "The new passwords do not match."
                        else -> null
                    }
                    if (validation == null) onSubmit(chosen, identifier, password,
                        if (needsPasswordChange) newPassword else "")
                },
                enabled = !busy && identifier.isNotBlank() && password.isNotEmpty() &&
                    (!needsPasswordChange || (newPassword.length >= 12 && newPassword == confirmPassword)),
                modifier = Modifier.fillMaxWidth()
            ) { Text(if (needsPasswordChange) "Set password and sign in" else "Sign in") }
            if (chosen == Portal.FARMER) {
                TextButton(onClick = onRegister, enabled = !busy) { Text("Farmer Registration") }
            }
        }
    }
}
