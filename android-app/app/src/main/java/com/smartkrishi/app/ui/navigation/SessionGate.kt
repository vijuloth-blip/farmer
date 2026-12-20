package com.smartkrishi.app.ui.navigation

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.ui.theme.*
import com.smartkrishi.app.BuildConfig
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.smartkrishi.app.data.local.SecurePrefs
import com.smartkrishi.app.data.model.LoginRequest
import com.smartkrishi.app.data.model.FarmerQuestion
import com.smartkrishi.app.data.remote.RetrofitClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun SessionGate(content: @Composable (Portal, () -> Unit) -> Unit) {
    val context = LocalContext.current.applicationContext
    // Storage may be unavailable after backup/restore; fail closed, never fall into demo access.
    val prefs = remember(context) { runCatching { SecurePrefs(context) }.getOrNull() }
    if (prefs == null) {
        Text("Secure sign-in storage is unavailable. Reopen the app or contact support.",
            modifier = Modifier.padding(24.dp))
        return
    }
    val scope = rememberCoroutineScope()
    var portal by remember { mutableStateOf<Portal?>(null) }
    var busy by remember { mutableStateOf(prefs.jwtToken != null) }
    var message by remember { mutableStateOf<String?>(null) }
    var needsAuthCode by remember { mutableStateOf(false) }
    var questionReload by remember { mutableIntStateOf(0) }

    val api = remember(prefs, scope) {
        RetrofitClient.create(prefs) {
            scope.launch {
                if (prefs.jwtToken == null) portal = null
            }
        }
    }
    val signOut: () -> Unit = {
        prefs.clearSession()
        portal = null
        message = null
        needsAuthCode = false
    }

    LaunchedEffect(api) {
        if (prefs.jwtToken != null) {
            try {
                val response = api.session()
                portal = if (response.isSuccessful && response.body()?.success == true) {
                    Portal.forRole(response.body()?.data?.role)
                } else null
                if (portal == null) {
                    prefs.clearSession()
                    message = "Sign in again to verify your session."
                }
            } catch (ex: CancellationException) {
                throw ex
            } catch (_: Exception) {
                message = "Could not verify the saved session. Check the server and sign in again."
            } finally {
                busy = false
            }
        }
    }

    val signedIn = portal
    if (signedIn != null) {
        key(signedIn) {
            Column(Modifier.fillMaxSize()) {
                if (signedIn != Portal.FARMER) Text("Preview tools · Sample data only. Changes are not saved.",
                    modifier = Modifier.padding(12.dp),
                    style = MaterialTheme.typography.labelMedium)
                Box(Modifier.weight(1f).fillMaxWidth()) { content(signedIn, signOut) }
            }
        }
        return
    }

    SignInForm(
        busy = busy,
        error = message,
        needsAuthCode = needsAuthCode,
        onPortalChanged = { needsAuthCode = false; message = null },
        questionReload = questionReload,
        loadQuestion = {
            val response = api.loginQuestion()
            if (response.isSuccessful && response.body()?.success == true) response.body()?.data else null
        },
        onRegister = {
            val url = BuildConfig.API_BASE_URL.substringBefore("/api/v1/") + "/#registration"
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { context.startActivity(intent) }.onFailure { message = "Open registration in a browser." }
        },
        onSubmit = { chosen, identifier, password, otp, questionId, answer ->
            if (!busy) {
                busy = true
                message = null
                scope.launch {
                    try {
                        prefs.clearSession()
                        val request = LoginRequest(identifier.trim(), password, otp.trim(),
                            questionId = questionId, mathAnswer = answer)
                        val response = when (chosen) {
                            Portal.FARMER -> api.farmerLogin(request)
                            Portal.EMPLOYEE -> api.employeeLogin(request)
                            Portal.ADMIN -> api.adminLogin(request)
                        }
                        val result = response.body()
                        val data = result?.data
                        when {
                            !response.isSuccessful || result?.success != true -> {
                                message = when (response.code()) {
                                    422 -> "That answer was incorrect or expired. Try the new question."
                                    401 -> "Check your sign-in details and authenticator code."
                                    403 -> accessAdvice(response.errorBody()?.string())
                                    423 -> "Account temporarily locked. Try again later."
                                    else -> "Sign-in is unavailable. Check the server and try again."
                                }
                            }
                            data?.token.isNullOrBlank() && data?.mfaRequired == true -> {
                                needsAuthCode = true
                                message = "Enter the code from your authenticator app."
                            }
                            data?.token.isNullOrBlank() -> message = "The server did not confirm a session."
                            else -> {
                                prefs.jwtToken = data?.token
                                val session = api.session()
                                val verified = if (session.isSuccessful && session.body()?.success == true) {
                                    Portal.forRole(session.body()?.data?.role)
                                } else null
                                if (verified == chosen) {
                                    portal = verified
                                    needsAuthCode = false
                                } else {
                                    prefs.clearSession()
                                    message = "The server did not confirm access to this portal."
                                }
                            }
                        }
                    } catch (ex: CancellationException) {
                        throw ex
                    } catch (_: Exception) {
                        prefs.clearSession()
                        message = "Could not connect to the Smart Krishi server."
                    } finally {
                        questionReload++
                        busy = false
                    }
                }
            }
        }
    )
}

internal fun accessAdvice(json: String?): String {
    val result = runCatching { com.google.gson.JsonParser.parseString(json).asJsonObject }.getOrNull()
    val reason = runCatching { result?.getAsJsonArray("errors")?.firstOrNull()?.asString
        ?: result?.get("message")?.asString }.getOrNull()
    return when (reason) {
        "TEMP_PASSWORD_EXPIRED", "Temporary password expired; request Admin reset" ->
            "Temporary password expired. Request an authorized reset."
        "MFA_SETUP_REQUIRED", "Authenticator setup required" ->
            "Contact your administrator to finish authenticator enrollment."
        "PASSWORD_CHANGE_REQUIRED", "Contact your administrator to change your password" ->
            "Contact your administrator to complete the required password change."
        "PORTAL_MISMATCH", "Admin privileges required", "Employee role required", "Farmer role required" ->
            "Select your assigned portal or ask an administrator to verify access."
        else -> "Access denied. Contact support without sharing your password or codes."
    }
}

@Composable
private fun SignInForm(
    busy: Boolean,
    error: String?,
    needsAuthCode: Boolean,
    onPortalChanged: () -> Unit,
    questionReload: Int,
    loadQuestion: suspend () -> FarmerQuestion?,
    onRegister: () -> Unit,
    onSubmit: (Portal, String, String, String, String?, String?) -> Unit
) {
    var chosen by remember { mutableStateOf(Portal.FARMER) }
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var otp by remember { mutableStateOf("") }
    var question by remember { mutableStateOf<FarmerQuestion?>(null) }
    var answer by remember { mutableStateOf("") }
    var retry by remember { mutableIntStateOf(0) }
    var questionLoading by remember { mutableStateOf(false) }
    LaunchedEffect(chosen, questionReload, retry) {
        question = null
        answer = ""
        run {
            questionLoading = true
            try { question = loadQuestion() }
            catch (ex: CancellationException) { throw ex }
            catch (_: Exception) { question = null }
            finally { questionLoading = false }
        }
    }
    Scaffold { insets ->
        Column(
            modifier = Modifier.fillMaxSize().padding(insets)
                .imePadding().verticalScroll(rememberScrollState()).padding(16.dp),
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
                                identifier = ""; password = ""; otp = ""
                                onPortalChanged()
                            }
                        },
                        label = { Text(choice.title, fontSize = 13.sp) }
                    )
                }
            }
            OutlinedTextField(
                value = identifier, onValueChange = { identifier = it },
                modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                label = { Text("Email, mobile (+91) or account ID") }
            )
            OutlinedTextField(
                value = password, onValueChange = { password = it },
                modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                label = { Text("Password") },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
            )
            run {
                val current = question
                if (current != null) {
                    OutlinedTextField(
                        value = answer, onValueChange = { answer = it.filter { c -> c in '0'..'9' }.take(2) },
                        modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                        label = { Text("Security check: ${current.left} + ${current.right} = ?") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                    )
                } else {
                    Text(if (questionLoading) "Loading security question…" else "Security question unavailable.")
                    TextButton(onClick = { retry++ }, enabled = !busy && !questionLoading) {
                        Text("Try another question")
                    }
                }
            }
            if (needsAuthCode) {
                OutlinedTextField(
                    value = otp, onValueChange = { otp = it.filter(Char::isDigit).take(6) },
                    modifier = Modifier.fillMaxWidth(), enabled = !busy, singleLine = true,
                    label = { Text("Authenticator code") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword)
                )
            }
            if (error != null) Text(error)
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            Button(
                onClick = {
                    onSubmit(chosen, identifier, password, if (needsAuthCode) otp else "",
                        question?.id, answer)
                },
                enabled = !busy && identifier.isNotBlank() && password.isNotEmpty() &&
                    (!needsAuthCode || otp.length == 6) &&
                    question != null && answer.isNotEmpty(),
                modifier = Modifier.fillMaxWidth()
            ) { Text(if (needsAuthCode) "Verify and sign in" else "Sign in") }
            if (chosen == Portal.FARMER) {
                TextButton(onClick = onRegister, enabled = !busy) { Text("Farmer Registration") }
            }
        }
    }
}
