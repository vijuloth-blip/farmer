package com.smartkrishi.app.ui.navigation

import androidx.compose.foundation.layout.*
import androidx.compose.ui.unit.dp
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import com.smartkrishi.app.R
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.admin.AdminSecurityScreen
import com.smartkrishi.app.ui.employee.EmployeeOpsScreen
import com.smartkrishi.app.ui.farmer.*

@Composable
fun SmartKrishiRoot() {
    SessionGate { role, signOut -> SignedInPortal(role, signOut) }
}

@Composable
private fun SignedInPortal(role: Portal, signOut: () -> Unit) {
    val repo = remember { SmartKrishiRepository() }
    var farmerTab by remember { mutableIntStateOf(0) }

    when (role) {
        Portal.EMPLOYEE -> EmployeeOpsScreen(repo = repo, onSignOut = signOut)
        Portal.ADMIN -> AdminSecurityScreen(repo = repo, onSignOut = signOut)
        Portal.FARMER -> Scaffold(
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(selected = farmerTab == 0, onClick = { farmerTab = 0 }, icon = { Icon(Icons.Default.Home, null) }, label = { Text(stringResource(R.string.nav_home)) })
                    NavigationBarItem(selected = farmerTab == 1, onClick = { farmerTab = 1 }, icon = { Icon(Icons.Default.Grass, null) }, label = { Text(stringResource(R.string.nav_crops)) })
                    NavigationBarItem(selected = farmerTab == 2, onClick = { farmerTab = 2 }, icon = { Icon(Icons.Default.CurrencyRupee, null) }, label = { Text(stringResource(R.string.nav_expenses)) })
                    NavigationBarItem(selected = farmerTab == 3, onClick = { farmerTab = 3 }, icon = { Icon(Icons.Default.TrendingUp, null) }, label = { Text(stringResource(R.string.nav_market)) })
                    NavigationBarItem(selected = farmerTab == 4, onClick = { farmerTab = 4 }, icon = { Icon(Icons.Default.Person, null) }, label = { Text(stringResource(R.string.nav_profile)) })
                }
            }
        ) { padding ->
            Column(Modifier.padding(padding)) {
                if (farmerTab in 1..3) Text("Preview · Example records only, changes are not saved.",
                    modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.labelMedium)
                when (farmerTab) {
                    0 -> FarmerHomeScreen(onSignOut = signOut)
                    1 -> FarmerCropsScreen(repo)
                    2 -> FarmerExpensesScreen(repo)
                    3 -> FarmerMarketScreen(repo)
                    else -> FarmerProfileScreen(onSignOut = signOut)
                }
            }
        }
    }
}
