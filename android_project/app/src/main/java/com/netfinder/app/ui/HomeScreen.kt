package com.netfinder.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netfinder.app.data.OperatorRank

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(viewModel: NetFinderViewModel) {
    val uiState by viewModel.uiState.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("NetFinder", fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = { viewModel.refreshCurrentLocationAndCoverage() }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh")
                    }
                }
            )
        },
        bottomBar = {
            Surface(tonalElevation = 8.dp, modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = { viewModel.scanAndShareMySignal() },
                    enabled = !uiState.isScanning,
                    modifier = Modifier.fillMaxWidth().padding(16.dp).height(54.dp),
                    shape = RoundedCornerShape(27.dp)
                ) {
                    if (uiState.isScanning) {
                        CircularProgressIndicator(modifier = Modifier.size(24.dp), color = MaterialTheme.colorScheme.onPrimary)
                        Spacer(Modifier.width(10.dp))
                        Text("Auto-Scanning 5G, 4G & 2G...")
                    } else {
                        Icon(Icons.Default.Upload, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Scan & Share My Signal (1-Tap Auto-Scan)", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                ElevatedCard(shape = RoundedCornerShape(20.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Area: ${uiState.currentAreaKey}", fontWeight = FontWeight.Bold)
                            if (uiState.isOverall5GAvailableHere) {
                                Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFFD1FAE5)) {
                                    Text("5G Available Here ⚡", color = Color(0xFF065F46), modifier = Modifier.padding(6.dp))
                                }
                            }
                        }
                    }
                }
            }
            items(uiState.rankedOperators) { op ->
                Card(shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("#${op.rank}", fontWeight = FontWeight.Bold, fontSize = 20.sp)
                                Spacer(Modifier.width(12.dp))
                                Column {
                                    Text(op.operator, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                                    Text("${op.avgDbm} dBm • ${op.avgSpeedMbps} Mbps", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                            // 5G, 4G, and 2G Availability Pills
                            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Surface(shape = RoundedCornerShape(8.dp), color = if (op.has5G) Color(0xFFDCFCE7) else Color(0xFFF1F5F9)) {
                                    Text(if (op.has5G) "5G ✅" else "4G Only", modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                                Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFDBEAFE)) {
                                    Text("4G ✅", modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp), fontSize = 11.sp)
                                }
                                Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFFFEF3C7)) {
                                    Text("2G ✅", modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp), fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
