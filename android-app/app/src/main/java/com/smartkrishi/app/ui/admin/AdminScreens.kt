package com.smartkrishi.app.ui.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.components.*
import com.smartkrishi.app.ui.theme.*
import com.smartkrishi.app.util.Formatters

@Composable
fun AdminSecurityScreen(repo: SmartKrishiRepository, onSignOut: () -> Unit) {
    val actorRole = "DISTRICT_ADMIN"
    var roleFilter by remember { mutableStateOf("employees") } // Strictly filters SQL/list rows!
    var newEmpName by remember { mutableStateOf("K. Naveen Kumar") }
    var createdBanner by remember { mutableStateOf("") }
    var toastMsg by remember { mutableStateOf("") }

    val filtered = when (roleFilter) {
        "employees" -> repo.users.filter { it.role != "FARMER" }
        "farmers" -> repo.users.filter { it.role == "FARMER" }
        else -> repo.users
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 28.dp) // Prevents clipping on compact screens
    ) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Admin Security & 2FA", fontSize = 21.sp, fontWeight = FontWeight.Bold, color = SlateGreen)
                    Text("Tab 9 • /admin/security • $actorRole", fontSize = 11.sp, color = MutedText)
                }
                TextButton(onClick = onSignOut) { Text("Log out") }
            }
            if (toastMsg.isNotEmpty()) StatusBadge(toastMsg)
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                KpiTile("Staff 2FA", "28 / 28", "100% Active", darkHero = true, modifier = Modifier.weight(1f))
                KpiTile("Farmer 2FA", "9,420", "63.6% Enabled", modifier = Modifier.weight(1f))
            }
        }
        item {
            BentoCard {
                Text("Global 2FA policy", fontWeight = FontWeight.Bold, color = SlateGreen)
                Text("Open the signed-in Admin Security page on the website to view the server policy and available changes.",
                    fontSize = 12.sp, color = MutedText)
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(selected = roleFilter == "all", onClick = { roleFilter = "all" }, label = { Text("All") })
                FilterChip(selected = roleFilter == "employees", onClick = { roleFilter = "employees" }, label = { Text("Employees") })
                FilterChip(selected = roleFilter == "farmers", onClick = { roleFilter = "farmers" }, label = { Text("Farmers") })
            }
        }
        items(filtered, key = { it.id }) { u ->
            BentoCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("${u.fullName} (${u.usernameCode})", fontWeight = FontWeight.Bold, color = SlateGreen, fontSize = 13.sp)
                        Text("${u.role} • 2FA: ${if (repo.effective2fa(u)) "ON" else "OFF"}", fontSize = 11.sp, color = MutedText)
                    }
                    TextButton(onClick = {
                        toastMsg = if (Formatters.canManage(actorRole, u.role)) {
                            "Reset PWD + token_version++ for ${u.usernameCode}"
                        } else {
                            "403 Privilege Guard: cannot reset ${u.role}"
                        }
                    }) { Text("Reset PWD") }
                }
            }
        }
        item {
            BentoCard {
                Text("Generate New Employee Credentials", fontWeight = FontWeight.Bold, color = SlateGreen)
                Spacer(Modifier.height(6.dp))
                OutlinedTextField(
                    value = newEmpName,
                    onValueChange = { newEmpName = it },
                    label = { Text("Full Name") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Text("Next Auto ID: ${repo.nextEmployeeCode("DVG")}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = FreshEmerald)
                Spacer(Modifier.height(6.dp))
                Button(
                    onClick = {
                        val res = repo.provisionEmployee(actorRole, newEmpName, "FIELD_OFFICER", "Channagiri")
                        createdBanner = if (res != null) "Created ${res.employeeId} • One-Time PWD: ${res.oneTimeTempPassword}" else "403 Denied"
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Create ID & Generate 14-Char Temp PWD") }
                if (createdBanner.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    Text(createdBanner, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = AmberInk)
                }
            }
        }
        item {
            BentoCard {
                Text("Security Hardening Controls", fontWeight = FontWeight.Bold, color = SlateGreen)
                Spacer(Modifier.height(6.dp))
                Text("• Session & Device Control (30m timeout, Revoke All)", fontSize = 12.sp)
                Text("• Brute-Force & IP Guard (5-try lockout, IP allowlist)", fontSize = 12.sp)
                Text("• Passkey / WebAuthn (Beta — hardware keys ready)", fontSize = 12.sp)
                Text("• Anomaly & Policy Alerts (geo-login, 90d rotation)", fontSize = 12.sp)
            }
        }
    }
}
