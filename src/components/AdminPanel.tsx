import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  History, 
  Settings, 
  TrendingUp, 
  FileText, 
  CheckCircle,
  Clock,
  LogOut,
  Save,
  Loader2,
  Trash2,
  Settings2
} from 'lucide-react';
import { localStore } from '../lib/mockStore';
import { auth, signOut } from '../lib/firebase';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from './ui/table';
import { KioskSettings, PrintJob, Transaction } from '../types';

interface AdminPanelProps {
  settings: KioskSettings;
  onClose: () => void;
}

export default function AdminPanel({ settings, onClose }: AdminPanelProps) {
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isUpdating, setIsUpdating] = useState(false);
  const [localPaperCost, setLocalPaperCost] = useState((settings.paperCost || 1.0).toString());
  const [localInkBlack, setLocalInkBlack] = useState((settings.inkCostFullBlack || 1.35).toString());
  const [localInkColor, setLocalInkColor] = useState((settings.inkCostFullColor || 3.50).toString());
  const [localFee, setLocalFee] = useState((settings.transactionFee || 2.0).toString());

  useEffect(() => {
    // Sync with localStore
    const updateLocalState = () => {
      setJobs(localStore.jobs);
      setTransactions(localStore.transactions);
    };

    updateLocalState();
    const unsubscribe = localStore.subscribe(updateLocalState);
    return () => unsubscribe();
  }, []);

  const handleUpdateSettings = async () => {
    setIsUpdating(true);
    localStore.updateSettings({
      paperCost: parseFloat(localPaperCost),
      inkCostFullBlack: parseFloat(localInkBlack),
      inkCostFullColor: parseFloat(localInkColor),
      transactionFee: parseFloat(localFee)
    });
    setIsUpdating(false);
  };

  const handleUpdateJobStatus = async (jobId: string, status: string) => {
    localStore.updateJob(jobId, { status: status as any });
  };

  const handleDeleteJob = async (jobId: string) => {
    if (confirm("Are you sure you want to delete this job record?")) {
      localStore.deleteJob(jobId);
    }
  };

  const totalRevenue = transactions.reduce((sum, tx) => sum + (tx.status === 'success' ? tx.total : 0), 0);
  const totalJobs = jobs.length;
  const completedJobs = jobs.filter(j => j.status === 'completed').length;

  return (
    <div className="h-full w-full bg-[#f0f9f4] flex overflow-hidden">
      {/* Sidebar - High Density Aesthetic */}
      <aside className="w-64 border-r border-[#a7d7c5] bg-white h-full flex flex-col shrink-0 shadow-sm">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
             <div className="w-8 h-8 bg-[#74b49b] rounded flex items-center justify-center text-white font-bold">A</div>
             <div>
                <h2 className="text-xs uppercase tracking-widest font-black text-[#5c8a74]">Control Center</h2>
                <p className="text-[10px] text-[#74b49b] font-bold">System Admin v1.0</p>
             </div>
          </div>
          
          <nav className="space-y-1">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'activities', label: 'Live Queue', icon: Clock },
              { id: 'history', label: 'Tx History', icon: History },
              { id: 'settings', label: 'Kiosk Config', icon: Settings },
            ].map((item) => (
              <Button
                key={item.id}
                variant={activeTab === item.id ? 'secondary' : 'ghost'}
                className={`w-full justify-start gap-3 h-11 border transition-all ${
                  activeTab === item.id 
                  ? 'bg-[#def2e6] border-[#a7d7c5] text-[#2d4f41] font-bold' 
                  : 'bg-transparent border-transparent text-[#5c8a74] hover:bg-[#f0f9f4]'
                }`}
                onClick={() => setActiveTab(item.id)}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-6 border-t border-[#a7d7c5] font-mono bg-[#fbfdfc]">
           <div className="text-[9px] text-[#5c8a74] uppercase font-bold tracking-widest mb-1">TERMINAL ACCESS</div>
           <div className="text-[11px] font-bold truncate mb-4 text-[#2d4f41]">{auth.currentUser?.email}</div>
           <Button variant="outline" className="w-full gap-2 border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold h-9" onClick={() => signOut(auth)}>
              <LogOut className="h-3.5 w-3.5" /> SIGN OUT
           </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden flex flex-col p-8 bg-[#f0f9f4]">
        <div className="flex items-center justify-between mb-8 shrink-0">
          <div>
             <h1 className="text-3xl font-black text-[#2d4f41] capitalize tracking-tighter">{activeTab.replace('-', ' ')}</h1>
             <p className="text-sm text-[#5c8a74] font-medium flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                PastelPrint Node #{settings.kioskId.split('-')[1]} • Asia-Southeast1
             </p>
          </div>
          <Button 
            className="bg-white border-[#a7d7c5] text-[#5c8a74] hover:bg-[#def2e6] font-bold shadow-sm"
            variant="outline" 
            onClick={onClose}
          >
            EXIT TO KIOSK
          </Button>
        </div>

        <ScrollArea className="flex-1">
          {activeTab === 'dashboard' && (
            <div className="space-y-6 pb-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="border-[#a7d7c5] shadow-sm">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-[#5c8a74] font-bold uppercase text-[10px] tracking-widest">Revenue (Success Only)</CardDescription>
                    <CardTitle className="text-4xl font-black text-[#2d4f41]">₱{totalRevenue.toFixed(2)}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-[11px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full w-fit border border-green-100">
                       <TrendingUp className="h-3 w-3" /> +12.5% VS PRIOR WEEK
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-[#a7d7c5] shadow-sm">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-[#5c8a74] font-bold uppercase text-[10px] tracking-widest">Active Job Queue</CardDescription>
                    <CardTitle className="text-4xl font-black text-[#2d4f41]">{totalJobs - completedJobs}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-[11px] text-[#74b49b] font-bold bg-[#def2e6] px-2 py-0.5 rounded-full w-fit border border-[#a7d7c5]">
                       {jobs.filter(j => j.status === 'pending').length} WAITING PAYMENT
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-[#a7d7c5] shadow-sm">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-[#5c8a74] font-bold uppercase text-[10px] tracking-widest">Unit Connectivity</CardDescription>
                    <CardTitle className="text-4xl font-black capitalize text-green-600">{settings.status}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-1 text-[11px] text-green-600 font-bold uppercase tracking-tighter">
                       ESP32 Latency: 42ms • READY
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-[#a7d7c5] shadow-sm overflow-hidden">
                <CardHeader className="bg-white border-b border-[#f0f9f4]">
                  <CardTitle className="text-lg">Recent Kiosk Activity</CardTitle>
                  <CardDescription>Real-time transaction & status feed</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                   <Table>
                      <TableHeader className="bg-[#fbfcfa]">
                        <TableRow className="border-[#f0f9f4] hover:bg-transparent">
                          <TableHead className="text-[10px] font-bold uppercase text-[#5c8a74]">Source File</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase text-[#5c8a74]">Time</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase text-[#5c8a74]">Collection</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase text-[#5c8a74]">State</TableHead>
                          <TableHead className="text-right text-[10px] font-bold uppercase text-[#5c8a74]">Cmd</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {jobs.slice(0, 10).map((job) => (
                          <TableRow key={job.id} className="border-[#f0f9f4]">
                            <TableCell className="font-bold text-xs max-w-[200px] truncate underline decoration-[#a7d7c5] decoration-2 underline-offset-4">{job.fileName}</TableCell>
                            <TableCell className="text-[10px] font-mono text-[#5c8a74]">{new Date(job.createdAt).toLocaleTimeString()}</TableCell>
                            <TableCell className="font-bold text-xs italic">₱{job.totalCost?.toFixed(2)}</TableCell>
                            <TableCell>
                               <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border ${
                                  job.status === 'completed' ? 'bg-green-50 text-green-600 border-green-200' : 
                                  job.status === 'paid' ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-gray-50 text-gray-400 border-gray-200'
                               }`}>
                                 {job.status}
                               </span>
                            </TableCell>
                            <TableCell className="text-right">
                              {job.status === 'paid' && (
                                <Button className="h-7 text-[10px] font-black bg-[#74b49b] hover:bg-[#5c8a74]" size="sm" onClick={() => handleUpdateJobStatus(job.id, 'completed')}>DONE</Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                   </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'activities' && (
             <Card>
               <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Job ID</TableHead>
                        <TableHead>File</TableHead>
                        <TableHead>Pages/Copies</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Management</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobs.map((job) => (
                        <TableRow key={job.id}>
                          <TableCell className="font-mono text-xs uppercase">{job.id.slice(0, 8)}</TableCell>
                          <TableCell>{job.fileName}</TableCell>
                          <TableCell>{job.pages} pgs / {job.copies} cps</TableCell>
                          <TableCell>
                             <select 
                                className="bg-muted text-xs p-1 rounded font-medium"
                                value={job.status}
                                onChange={(e) => handleUpdateJobStatus(job.id, e.target.value)}
                             >
                                <option value="pending">Pending</option>
                                <option value="paid">Paid</option>
                                <option value="printing">Printing</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                             </select>
                          </TableCell>
                          <TableCell className="text-right">
                             <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDeleteJob(job.id)}>
                                <Trash2 className="h-4 w-4" />
                             </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
               </CardContent>
             </Card>
          )}

          {activeTab === 'history' && (
            <Card>
               <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Base Amount</TableHead>
                        <TableHead>Fee</TableHead>
                        <TableHead className="text-right">Total Paid</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="text-xs">{new Date(tx.timestamp).toLocaleString()}</TableCell>
                          <TableCell className="capitalize">{tx.method}</TableCell>
                          <TableCell>₱{tx.amount.toFixed(2)}</TableCell>
                          <TableCell>₱{tx.fee.toFixed(2)}</TableCell>
                          <TableCell className="text-right font-bold text-primary">₱{tx.total.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
               </CardContent>
             </Card>
          )}

          {activeTab === 'settings' && (
            <div className="max-w-xl space-y-6">
               <Card>
                  <CardHeader>
                    <CardTitle>Rates & Fees</CardTitle>
                    <CardDescription>Set the pricing for your printing kiosk</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                     <div className="space-y-2">
                        <label className="text-sm font-medium">Paper Cost per Sheet (₱)</label>
                        <Input 
                          type="number" 
                          value={localPaperCost} 
                          onChange={(e) => setLocalPaperCost(e.target.value)} 
                        />
                     </div>
                     <div className="space-y-2">
                        <label className="text-sm font-medium">Ink Cost (Full Black) (₱)</label>
                        <Input 
                          type="number" 
                          value={localInkBlack} 
                          onChange={(e) => setLocalInkBlack(e.target.value)} 
                        />
                     </div>
                     <div className="space-y-2">
                        <label className="text-sm font-medium">Ink Cost (Full Color) (₱)</label>
                        <Input 
                          type="number" 
                          value={localInkColor} 
                          onChange={(e) => setLocalInkColor(e.target.value)} 
                        />
                     </div>
                     <div className="space-y-2">
                        <label className="text-sm font-medium">Service Fee (₱)</label>
                        <Input 
                          type="number" 
                          value={localFee} 
                          onChange={(e) => setLocalFee(e.target.value)} 
                        />
                     </div>
                     <p className="text-xs text-muted-foreground italic">
                        Note: Prices are calculated per pixel (8.7M pixels = 100% density).
                     </p>
                  </CardContent>
                  <Separator />
                  <div className="p-6 flex justify-end">
                     <Button 
                        disabled={isUpdating} 
                        onClick={handleUpdateSettings}
                        className="gap-2"
                     >
                        {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Save Changes
                     </Button>
                  </div>
               </Card>

               <Card className="border-orange-200 bg-orange-50/20">
                  <CardHeader>
                     <CardTitle className="text-orange-900 flex items-center gap-2">
                        <Settings2 className="h-5 w-5" />
                        Hardware Simulator (Debug)
                     </CardTitle>
                     <CardDescription className="text-orange-700 font-medium">
                        Test how the kiosk detects real hardware events.
                     </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                           <span className="text-[10px] font-black uppercase text-orange-800 tracking-widest">USB Media</span>
                           <div className="flex gap-2">
                              <Button 
                                 size="sm" 
                                 className="flex-1 bg-orange-600 hover:bg-orange-700 h-8 text-[9px] font-black uppercase tracking-tighter"
                                 onClick={async () => {
                                 await fetch('/api/admin/simulate-hardware', {
                                    method: 'POST',
                                    headers: {'Content-Type': 'application/json'},
                                    body: JSON.stringify({ action: 'plug_usb', filename: 'Kiosk_Manual_Print.pdf' })
                                 });
                                 }}
                              >
                                 Plug USB
                              </Button>
                              <Button 
                                 size="sm" 
                                 variant="outline"
                                 className="flex-1 border-orange-200 h-8 text-[9px] font-black uppercase tracking-tighter text-orange-700"
                                 onClick={async () => {
                                 await fetch('/api/admin/simulate-hardware', {
                                    method: 'POST',
                                    headers: {'Content-Type': 'application/json'},
                                    body: JSON.stringify({ action: 'unplug_usb' })
                                 });
                                 }}
                              >
                                 Unplug
                              </Button>
                           </div>
                        </div>
                        <div className="space-y-2">
                           <span className="text-[10px] font-black uppercase text-orange-800 tracking-widest">Bluetooth</span>
                           <Button 
                              size="sm" 
                              className="w-full bg-orange-600 hover:bg-orange-700 h-8 text-[9px] font-black uppercase tracking-tighter"
                              onClick={async () => {
                                 await fetch('/api/admin/simulate-hardware', {
                                 method: 'POST',
                                 headers: {'Content-Type': 'application/json'},
                                 body: JSON.stringify({ action: 'send_bluetooth', filename: 'Incoming_User_File.jpg' })
                                 });
                              }}
                           >
                              Receive File (BT)
                           </Button>
                        </div>
                     </div>
                     <p className="text-[9px] text-orange-600 font-bold uppercase tracking-tight italic text-center">
                        * Triggers filesystem events in USB/BT mock directories
                     </p>
                  </CardContent>
               </Card>

               <Card>
                  <CardHeader>
                    <CardTitle>Kiosk Information</CardTitle>
                    <CardDescription>System identifiers and status override</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                     <div className="flex justify-between items-center py-2 border-b">
                        <span className="text-sm">Kiosk ID</span>
                        <span className="font-mono text-xs font-bold">{settings.kioskId}</span>
                     </div>
                     <div className="flex justify-between items-center py-2 border-b">
                        <span className="text-sm">Maintenance Mode</span>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => localStore.updateSettings({ status: settings.status === 'online' ? 'offline' : 'online' })}
                        >
                          Toggle {settings.status === 'online' ? 'Offline' : 'Online'}
                        </Button>
                     </div>
                  </CardContent>
               </Card>
            </div>
          )}
        </ScrollArea>
      </main>
    </div>
  );
}
