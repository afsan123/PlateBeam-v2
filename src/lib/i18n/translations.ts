export type Locale = "en" | "bn";

export interface TranslationDict {
  common: {
    qrTables: string;
    fohStaff: string;
    kitchenKds: string;
    admin: string;
    currency: string;
    lock: string;
    localSync: string;
    syncConflict: string;
    offlineQueued: string;
    syncing: string;
    postgresLive: string;
    table: string;
    guests: string;
    available: string;
    roles: {
      host: string;
      waiter: string;
      runner: string;
      busser: string;
      cashier: string;
      cook: string;
      bartender: string;
      expo: string;
      manager: string;
      owner: string;
      auditor: string;
    };
    statuses: {
      available: string;
      seated: string;
      ordering: string;
      in_kitchen: string;
      served: string;
      payment_requested: string;
      paid: string;
      dirty: string;
      bussing: string;
      cleaning: string;
      ordered: string;
      preparing: string;
      ready: string;
      voided: string;
      held: string;
      fired: string;
    };
  };
  home: {
    title: string;
    subtitle: string;
    restaurantLabel: string;
    openStaffBtn: string;
    chairs: string;
    seated: string;
    scanOpen: string;
  };
  login: {
    title: string;
    destination: string;
    forbiddenError: string;
    authFailed: string;
    networkError: string;
    clear: string;
    verifying: string;
    unlockSurface: string;
    demoPinsTitle: string;
    returnDirectory: string;
  };
  staff: {
    consoleTitle: string;
    signedInAs: string;
    roleLensLabel: string;
    allFoh: string;
    roleSummaries: {
      all: string;
      host: string;
      waiter: string;
      runner: string;
      busser: string;
      cashier: string;
    };
    filters: {
      all: string;
      active: string;
      billing: string;
      turnover: string;
    };
    urgentCalls: string;
    acknowledge: string;
    resolve: string;
    sessionCode: string;
    mergedInto: string;
    unmerge: string;
    qrPortal: string;
    estTotal: string;
    remainingBal: string;
    noActiveOrders: string;
    moreActions: string;
    tableActionsTitle: string;
    managerOnlyTitle: string;
    staffingModeLean: string;
    staffingModeBrigade: string;
    posPoolTitle: string;
    posAtDesk: string;
    posWithWaiter: string;
    assignPos: string;
    returnPos: string;
    mfsTrxPlaceholder: string;
    actions: {
      seatGuests: string;
      takeOrder: string;
      addItems: string;
      claimServe: string;
      requestBill: string;
      waitingCashier: string;
      printBillSettle: string;
      fireCourse: string;
      startPrep: string;
      markReady: string;
      markServed: string;
      confirmPaid: string;
      confirmed: string;
      markDirty: string;
      startBussing: string;
      sanitize: string;
      markCleanReady: string;
      handover: string;
      walkout: string;
      voidItem: string;
      moveTable: string;
      mergeTable: string;
      collectCash: string;
      collectPos: string;
      partialPlaceholder: string;
    };
    runnerQueueTitle: string;
    runnerEmpty: string;
    busserQueueTitle: string;
    busserEmpty: string;
    cashierQueueTitle: string;
    cashierEmpty: string;
    cashDrawerTitle: string;
    openingFloat: string;
    openDrawerBtn: string;
    cashierLabel: string;
    blindCloseHint: string;
    pettyCashTitle: string;
    amountPlaceholder: string;
    cashDrop: string;
    paidOut: string;
    blindCloseTitle: string;
    countedCashPlaceholder: string;
    closeDrawerBtn: string;
    notificationsTitle: string;
    markAllRead: string;
    noNotifications: string;
    managerPinTitle: string;
    managerPinHint: string;
    managerPinPlaceholder: string;
  };
  customer: {
    tableLocked: string;
    joinSessionTitle: string;
    joinSessionDesc: string;
    enterCodePlaceholder: string;
    joinTableBtn: string;
    invalidCode: string;
    shareLink: string;
    copiedLink: string;
    serviceSteps: {
      seated: string;
      ordered: string;
      preparing: string;
      served: string;
      settled: string;
    };
    menuTab: string;
    ordersBillTab: string;
    allCategories: string;
    soldOut86: string;
    addToCart: string;
    groupCartTitle: string;
    seatLabel: string;
    guestNamePlaceholder: string;
    holdMainsLabel: string;
    holdMainsHint: string;
    placeOrder: string;
    callWaiter: string;
    waiterCalled: string;
    viewBill: string;
    splitModeLabel: string;
    splitModes: {
      full: string;
      equal: string;
      by_item: string;
    };
    payMethodLabel: string;
    requestBillBtn: string;
    billConfirmed: string;
    cancelItem: string;
    subtotal: string;
    vat: string;
    serviceCharge: string;
    total: string;
    paidSoFar: string;
    remainingDue: string;
    searchPlaceholder: string;
    vegOnly: string;
    nutFree: string;
    chefsDeal: string;
    liveKitchenStatus: string;
    estWait: string;
    guestWifi: string;
    copyPassword: string;
    copiedPassword: string;
    viewReceipt: string;
    rateExperience: string;
    reviewThanks: string;
    reviewRecovery: string;
    sessionRotatedTitle: string;
    sessionRotatedDesc: string;
    rescanQr: string;
    tabMenu: string;
    tabCart: string;
    tabStatus: string;
    tabHelp: string;
    tabBill: string;
  };
  kitchen: {
    title: string;
    subtitle: string;
    stationAll: string;
    stationGrill: string;
    stationFry: string;
    stationBar: string;
    heldCoursesTitle: string;
    fireCourseBtn: string;
    allDayBatchTitle: string;
    recallBtn: string;
    recallDialogTitle: string;
    recallOrderBtn: string;
    closeBtn: string;
    emptyQueue: string;
    bumpItem: string;
    undoBump: string;
    refire: string;
    mark86: string;
    unmark86: string;
    startPrep: string;
    markReady: string;
  };
  admin: {
    title: string;
    tabs: {
      overview: string;
      menu: string;
      analytics: string;
      staff: string;
      settings: string;
    };
    addDishTitle: string;
    dishName: string;
    category: string;
    priceBdt: string;
    costBdt: string;
    prepMin: string;
    station: string;
    addDishBtn: string;
    deleteBtn: string;
    ingredientsTitle: string;
    restockPlus10: string;
    bomTitle: string;
    daypartsTitle: string;
    menuEngineeringTitle: string;
    staffPinsTitle: string;
    settingsTitle: string;
    snfEnabled: string;
    snfFloorLimit: string;
    saveSettings: string;
    zReportBtn: string;
    auditLogTitle: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  en: {
    common: {
      qrTables: "QR Tables",
      fohStaff: "FOH Staff",
      kitchenKds: "Kitchen KDS",
      admin: "Admin",
      currency: "Currency",
      lock: "Lock",
      localSync: "LOCAL SYNC",
      syncConflict: "SYNC CONFLICT",
      offlineQueued: "OFFLINE",
      syncing: "SYNCING...",
      postgresLive: "POSTGRES LIVE",
      table: "Table",
      guests: "Guests",
      available: "Available",
      roles: {
        host: "Host",
        waiter: "Waiter",
        runner: "Runner",
        busser: "Busser",
        cashier: "Cashier",
        cook: "Cook",
        bartender: "Bartender",
        expo: "Expo",
        manager: "Manager",
        owner: "Owner",
        auditor: "Auditor",
      },
      statuses: {
        available: "Available",
        seated: "Seated",
        ordering: "Ordering",
        in_kitchen: "In Kitchen",
        served: "Served",
        payment_requested: "Bill Requested",
        paid: "Paid",
        dirty: "Dirty",
        bussing: "Bussing",
        cleaning: "Cleaning",
        ordered: "Ordered",
        preparing: "Preparing",
        ready: "Ready",
        voided: "Voided",
        held: "Held",
        fired: "Fired",
      },
    },
    home: {
      title: "Table QR Directory & Floor Entry",
      subtitle:
        "Each physical table carries a unique QR code that locks the table automatically on scan. Open any table portal on mobile or launch the Staff Console in a second tab to watch live sync.",
      restaurantLabel: "Restaurant",
      openStaffBtn: "Open FOH Staff Console",
      chairs: "chairs",
      seated: "seated",
      scanOpen: "Scan / Open",
    },
    login: {
      title: "Staff PIN Sign-In",
      destination: "Destination",
      forbiddenError:
        "Your current role does not have access to that surface. Enter an authorized PIN.",
      authFailed: "Authentication failed.",
      networkError: "Network error while verifying PIN.",
      clear: "Clear",
      verifying: "Verifying...",
      unlockSurface: "Unlock Surface",
      demoPinsTitle: "Demo Shift PINs",
      returnDirectory: "Return to Floor QR Directory",
    },
    staff: {
      consoleTitle: "Floor & Counter",
      signedInAs: "Signed in as",
      roleLensLabel: "Workspace View",
      allFoh: "All Staff",
      roleSummaries: {
        all: "Full floor oversight, orders, billing, table cleaning & cash drawer.",
        host: "Seat arriving guests, move or combine tables & share table codes.",
        waiter: "Take orders, serve ready food, request bills & keep tables moving.",
        runner: "Pick up ready food & drinks from the kitchen pass.",
        busser: "Clear & clean finished tables for the next guests.",
        cashier: "Print bills, track portable POS machines, verify bKash/Nagad & close drawer.",
      },
      filters: {
        all: "All Tables",
        active: "Occupied",
        billing: "Billing",
        turnover: "Cleaning",
      },
      urgentCalls: "Guest Requests",
      acknowledge: "On It",
      resolve: "Done",
      sessionCode: "Table Code",
      mergedInto: "Combined → T",
      unmerge: "Separate",
      qrPortal: "Guest QR Menu",
      estTotal: "Est. Total",
      remainingBal: "Remaining Due",
      noActiveOrders: "No orders placed yet for this table.",
      moreActions: "Table Actions",
      tableActionsTitle: "Table Actions",
      managerOnlyTitle: "Manager Approval Only",
      staffingModeLean: "Lean Crew (Waiter = Run + Clean)",
      staffingModeBrigade: "Full Brigade (Dedicated Roles)",
      posPoolTitle: "Portable POS Machines",
      posAtDesk: "At Desk",
      posWithWaiter: "With",
      assignPos: "Hand to Waiter",
      returnPos: "Returned to Desk",
      mfsTrxPlaceholder: "bKash / Nagad TrxID (required for MFS)",
      actions: {
        seatGuests: "Seat Guests",
        takeOrder: "Take Order",
        addItems: "Add Items",
        claimServe: "Claim & Serve",
        requestBill: "Request Bill",
        waitingCashier: "Waiting for Cashier",
        printBillSettle: "Print Bill & Settle",
        fireCourse: "Cook Mains Now",
        startPrep: "Start Cooking",
        markReady: "Mark Ready",
        markServed: "Mark Served",
        confirmPaid: "Confirm Payment",
        confirmed: "PAID",
        markDirty: "Needs Cleaning",
        startBussing: "Start Clearing",
        sanitize: "Wipe & Sanitize",
        markCleanReady: "Mark Table Clean",
        handover: "Transfer Table",
        walkout: "Left Without Paying",
        voidItem: "Cancel Item",
        moveTable: "Move Table",
        mergeTable: "Combine Tables",
        collectCash: "+Cash",
        collectPos: "+Card POS",
        partialPlaceholder: "Amount",
      },
      runnerQueueTitle: "Food & Drink Runner Pass",
      runnerEmpty: "No ready or preparing tickets waiting at the pass.",
      busserQueueTitle: "Table Turnover & Cleaning Queue",
      busserEmpty: "All tables are clean and ready for seating.",
      cashierQueueTitle: "Pending Bills & Settlements",
      cashierEmpty: "No open bills or payment requests right now.",
      cashDrawerTitle: "Cashier Drawer Session",
      openingFloat: "Opening Float",
      openDrawerBtn: "Open Shift Cash Drawer",
      cashierLabel: "Cashier",
      blindCloseHint: "Expected cash hidden until Blind Close.",
      pettyCashTitle: "Petty Cash / Safe Drop",
      amountPlaceholder: "Amount",
      cashDrop: "Safe Drop",
      paidOut: "Paid Out",
      blindCloseTitle: "Blind Close Drawer",
      countedCashPlaceholder: "Counted cash",
      closeDrawerBtn: "Submit Blind Close",
      notificationsTitle: "Live Floor Alerts",
      markAllRead: "Mark all read",
      noNotifications: "No floor alerts yet.",
      managerPinTitle: "Manager Override PIN",
      managerPinHint: "Required for post-send voids & walkouts (Demo Owner: 9999).",
      managerPinPlaceholder: "Enter Manager PIN",
    },
    customer: {
      tableLocked: "Table-Locked Session",
      joinSessionTitle: "Join Table Group Order",
      joinSessionDesc:
        "This table already has an active dining session. Enter the 6-character Join Code from your tablemate or waiter.",
      enterCodePlaceholder: "6-char Join Code",
      joinTableBtn: "Join Table",
      invalidCode: "Invalid Join Code. Ask your waiter or tablemate.",
      shareLink: "Share Table Link",
      copiedLink: "Link Copied!",
      serviceSteps: {
        seated: "Seated",
        ordered: "Ordered",
        preparing: "Preparing",
        served: "Served",
        settled: "Settled",
      },
      menuTab: "Menu",
      ordersBillTab: "Orders & Bill",
      allCategories: "All",
      soldOut86: "Sold Out (86)",
      addToCart: "Add",
      groupCartTitle: "Shared Table Cart",
      seatLabel: "Seat",
      guestNamePlaceholder: "Your name",
      holdMainsLabel: "Hold Mains / Desserts (Fire Later)",
      holdMainsHint: "Starters fire now; kitchen holds mains until you or your waiter fire them.",
      placeOrder: "Place Order",
      callWaiter: "Call Waiter",
      waiterCalled: "Waiter Notified",
      viewBill: "Orders & Bill",
      splitModeLabel: "Split Mode",
      splitModes: {
        full: "Full Bill",
        equal: "Split Equal",
        by_item: "By Item",
      },
      payMethodLabel: "Payment Method",
      requestBillBtn: "Request Bill",
      billConfirmed: "Payment Confirmed",
      cancelItem: "Cancel",
      subtotal: "Subtotal",
      vat: "VAT",
      serviceCharge: "Service Charge",
      total: "Total",
      paidSoFar: "Paid So Far",
      remainingDue: "Remaining Due",
      searchPlaceholder: "Search dishes...",
      vegOnly: "Veg Only",
      nutFree: "Nut-Free",
      chefsDeal: "Chef's Deal",
      liveKitchenStatus: "Live Kitchen Status",
      estWait: "Est. Prep",
      guestWifi: "Guest Wi-Fi",
      copyPassword: "Copy Password",
      copiedPassword: "Copied",
      viewReceipt: "View Receipt",
      rateExperience: "Rate your dining experience",
      reviewThanks: "Thank you for your feedback!",
      reviewRecovery: "Floor manager has been alerted for immediate follow-up.",
      sessionRotatedTitle: "Table Session Updated",
      sessionRotatedDesc: "For table security, this session code has been rotated. Re-scan the table QR or enter the new Join Code.",
      rescanQr: "Enter New Join Code",
      tabMenu: "Menu",
      tabCart: "Cart",
      tabStatus: "Status",
      tabHelp: "Help",
      tabBill: "Bill",
    },
    kitchen: {
      title: "Kitchen & Bar Display",
      subtitle: "Live cooking orders, held mains, batch totals & out-of-stock sync.",
      stationAll: "All Stations (Pass)",
      stationGrill: "Grill / Mains",
      stationFry: "Fry / Tandoor",
      stationBar: "Bar / Drinks",
      heldCoursesTitle: "Waiting (Hold for Waiter)",
      fireCourseBtn: "Cook Now",
      allDayBatchTitle: "Total to Cook Now",
      recallBtn: "Completed Orders",
      recallDialogTitle: "Recently Completed Orders",
      recallOrderBtn: "Bring Back",
      closeBtn: "Close",
      emptyQueue: "No active orders for this station.",
      bumpItem: "Done / Ready",
      undoBump: "Undo Ready",
      refire: "Remake (Priority)",
      mark86: "Out of Stock",
      unmark86: "Back in Stock",
      startPrep: "Start Cooking",
      markReady: "Done / Ready",
    },
    admin: {
      title: "Operator & Audit Console",
      tabs: {
        overview: "Overview & Z-Reports",
        menu: "Menu, BOM & 86",
        analytics: "Dayparts & Matrix",
        staff: "Staff & PINs",
        settings: "Settings & Audit",
      },
      addDishTitle: "Add Menu Item",
      dishName: "Dish Name",
      category: "Category",
      priceBdt: "Price (BDT)",
      costBdt: "Cost (BDT)",
      prepMin: "Prep (min)",
      station: "Station",
      addDishBtn: "Add Dish",
      deleteBtn: "Delete",
      ingredientsTitle: "Pantry Inventory & Auto-86",
      restockPlus10: "+10 Restock",
      bomTitle: "Recipe BOM Links",
      daypartsTitle: "Daypart Schedules",
      menuEngineeringTitle: "Menu Engineering Matrix",
      staffPinsTitle: "Staff Roster & Shift PINs",
      settingsTitle: "Tax, Service Charge & Offline SnF",
      snfEnabled: "Store-and-Forward Offline Queue",
      snfFloorLimit: "Max Offline POS Floor Limit (BDT)",
      saveSettings: "Save Settings",
      zReportBtn: "Generate Z-Report",
      auditLogTitle: "Immutable Audit Trail",
    },
  },
  bn: {
    common: {
      qrTables: "কিউআর টেবিল",
      fohStaff: "স্টাফ কনসোল",
      kitchenKds: "কিচেন কেডিএস",
      admin: "অ্যাডমিন",
      currency: "মুদ্রা",
      lock: "লক",
      localSync: "লোকাল সিঙ্ক",
      syncConflict: "সিঙ্ক সমস্যা",
      offlineQueued: "অফলাইন",
      syncing: "সিঙ্ক হচ্ছে...",
      postgresLive: "লাইভ সিঙ্ক",
      table: "টেবিল",
      guests: "অতিথি",
      available: "খালি",
      roles: {
        host: "হোস্ট",
        waiter: "ওয়েটার",
        runner: "রানার",
        busser: "বাসার",
        cashier: "ক্যাশিয়ার",
        cook: "কুক",
        bartender: "বারটেন্ডার",
        expo: "এক্সপো",
        manager: "ম্যানেজার",
        owner: "মালিক",
        auditor: "অডিটর",
      },
      statuses: {
        available: "খালি",
        seated: "অতিথি বসেছে",
        ordering: "অর্ডার চলছে",
        in_kitchen: "রান্না হচ্ছে",
        served: "পরিবেশিত",
        payment_requested: "বিল চাওয়া হয়েছে",
        paid: "বিল পরিশোধিত",
        dirty: "অপরিষ্কার",
        bussing: "বাসন তোলা হচ্ছে",
        cleaning: "পরিষ্কার হচ্ছে",
        ordered: "অর্ডার এসেছে",
        preparing: "প্রস্তুত হচ্ছে",
        ready: "তৈরি",
        voided: "বাতিল",
        held: "হোল্ড",
        fired: "ফায়ার্ড",
      },
    },
    home: {
      title: "টেবিল কিউআর ডিরেক্টরি ও ফ্লোর এন্ট্রি",
      subtitle:
        "প্রতিটি টেবিলে একটি আলাদা কিউআর কোড রয়েছে যা স্ক্যান করলেই টেবিলটি লক হয়ে যায়। মোবাইলে টেবিল পোর্টাল খুলুন অথবা স্টাফ কনসোলে লাইভ সিঙ্ক দেখুন।",
      restaurantLabel: "রেস্টুরেন্ট",
      openStaffBtn: "স্টাফ কনসোল খুলুন",
      chairs: "আসন",
      seated: "বসেছে",
      scanOpen: "স্ক্যান / খুলুন",
    },
    login: {
      title: "স্টাফ পিন সাইন-ইন",
      destination: "গন্তব্য",
      forbiddenError: "আপনার বর্তমান রোলের এই পাতায় প্রবেশের অনুমতি নেই। সঠিক পিন দিন।",
      authFailed: "পিন যাচাই ব্যর্থ হয়েছে।",
      networkError: "পিন যাচাইয়ের সময় নেটওয়ার্ক ত্রুটি হয়েছে।",
      clear: "মুছুন",
      verifying: "যাচাই হচ্ছে...",
      unlockSurface: "আনলক করুন",
      demoPinsTitle: "ডেমো শিফট পিন",
      returnDirectory: "কিউআর ডিরেক্টরিতে ফিরে যান",
    },
    staff: {
      consoleTitle: "ফ্লোর ও কাউন্টার",
      signedInAs: "সাইন ইন",
      roleLensLabel: "রোল ভিউ",
      allFoh: "সকল স্টাফ",
      roleSummaries: {
        all: "সম্পূর্ণ ফ্লোর তদারকি, অর্ডার, বিল, টেবিল পরিষ্কার ও ক্যাশ ড্রয়ার।",
        host: "অতিথি বসানো, টেবিল পরিবর্তন বা যুক্ত করা ও টেবিল কোড শেয়ার।",
        waiter: "অর্ডার নেওয়া, তৈরি খাবার পরিবেশন, বিল চাওয়া ও টেবিল পরিষ্কার।",
        runner: "কিচেন থেকে তৈরি খাবার ও পানীয় দ্রুত টেবিলে পৌঁছে দেওয়া।",
        busser: "অপরিষ্কার টেবিল দ্রুত পরিষ্কার করে নতুন অতিথির জন্য প্রস্তুত করা।",
        cashier: "বিল প্রিন্ট, পিওএস মেশিন হিসাব, বিকাশ/নগদ যাচাই ও ক্যাশ ড্রয়ার।",
      },
      filters: {
        all: "সব টেবিল",
        active: "চালু টেবিল",
        billing: "বিলিং",
        turnover: "পরিষ্কার",
      },
      urgentCalls: "অতিথির অনুরোধ",
      acknowledge: "দেখেছি",
      resolve: "সমাধান",
      sessionCode: "টেবিল কোড",
      mergedInto: "যুক্ত → টেবিল",
      unmerge: "আলাদা করুন",
      qrPortal: "গেস্ট কিউআর মেনু",
      estTotal: "মোট বিল",
      remainingBal: "বাকি বিল",
      noActiveOrders: "এই টেবিলে এখনো কোনো অর্ডার নেই।",
      moreActions: "টেবিল অ্যাকশন",
      tableActionsTitle: "টেবিল অ্যাকশন",
      managerOnlyTitle: "শুধুমাত্র ম্যানেজার অনুমোদন",
      staffingModeLean: "লিন ক্রু (ওয়েটার = পরিবেশন + পরিষ্কার)",
      staffingModeBrigade: "ফুল ব্রিগেড (আলাদা স্টাফ)",
      posPoolTitle: "পোর্টেবল পিওএস মেশিন",
      posAtDesk: "ডেস্কে আছে",
      posWithWaiter: "ওয়েটারের কাছে",
      assignPos: "ওয়েটারকে দিন",
      returnPos: "ডেস্কে ফেরত",
      mfsTrxPlaceholder: "বিকাশ / নগদ TrxID দিন",
      actions: {
        seatGuests: "অতিথি বসান",
        takeOrder: "অর্ডার নিন",
        addItems: "আরো যোগ করুন",
        claimServe: "খাবার নিন ও পরিবেশন",
        requestBill: "বিল চান",
        waitingCashier: "ক্যাশিয়ারের অপেক্ষায়",
        printBillSettle: "বিল প্রিন্ট ও পেমেন্ট",
        fireCourse: "মেইন ডিশ রান্না শুরু করুন",
        startPrep: "রান্না শুরু",
        markReady: "তৈরি হয়েছে",
        markServed: "পরিবেশন সম্পন্ন",
        confirmPaid: "পেমেন্ট নিশ্চিত",
        confirmed: "পরিশোধিত",
        markDirty: "পরিষ্কার প্রয়োজন",
        startBussing: "বাসন তোলা শুরু",
        sanitize: "জীবাণুমুক্ত করুন",
        markCleanReady: "টেবিল পরিষ্কার করুন",
        handover: "ওয়েটার পরিবর্তন",
        walkout: "বিল না দিয়ে চলে গেছে",
        voidItem: "আইটেম বাতিল",
        moveTable: "টেবিল সরান",
        mergeTable: "টেবিল যুক্ত",
        collectCash: "+ক্যাশ",
        collectPos: "+কার্ড পিওএস",
        partialPlaceholder: "পরিমাণ",
      },
      runnerQueueTitle: "রানার পাস (তৈরি ও প্রস্তুত হচ্ছে)",
      runnerEmpty: "পাসে কোনো তৈরি বা চলমান অর্ডার নেই।",
      busserQueueTitle: "টেবিল পরিষ্কার ও টার্নওভার কিউ",
      busserEmpty: "সব টেবিল পরিষ্কার এবং নতুন অতিথির জন্য প্রস্তুত।",
      cashierQueueTitle: "বিল ও পেমেন্ট নিষ্পত্তি",
      cashierEmpty: "এই মুহূর্তে কোনো বকেয়া বিল বা পেমেন্ট অনুরোধ নেই।",
      cashDrawerTitle: "ক্যাশিয়ার ড্রয়ার সেশন",
      openingFloat: "ওপেনিং ফ্লোট",
      openDrawerBtn: "শিফট ক্যাশ ড্রয়ার খুলুন",
      cashierLabel: "ক্যাশিয়ার",
      blindCloseHint: "ব্লাইন্ড ক্লোজ না করা পর্যন্ত প্রত্যাশিত ক্যাশ গোপন থাকবে।",
      pettyCashTitle: "পেটি ক্যাশ / সেফ ড্রপ",
      amountPlaceholder: "টাকা",
      cashDrop: "সেফ ড্রপ",
      paidOut: "খরচ (পেইড আউট)",
      blindCloseTitle: "ব্লাইন্ড ক্লোজ ড্রয়ার",
      countedCashPlaceholder: "গণনাকৃত ক্যাশ",
      closeDrawerBtn: "ব্লাইন্ড ক্লোজ জমা দিন",
      notificationsTitle: "লাইভ ফ্লোর অ্যালার্ট",
      markAllRead: "সব পঠিত",
      noNotifications: "কোনো নতুন অ্যালার্ট নেই।",
      managerPinTitle: "ম্যানেজার ওভাররাইড পিন",
      managerPinHint: "আইটেম বাতিল ও ওয়াকআউটের জন্য প্রয়োজন (ডেমো মালিক: 9999)।",
      managerPinPlaceholder: "ম্যানেজার পিন দিন",
    },
    customer: {
      tableLocked: "টেবিল-লকড সেশন",
      joinSessionTitle: "টেবিল গ্রুপ অর্ডারে যোগ দিন",
      joinSessionDesc:
        "এই টেবিলে ইতিমধ্যে একটি সেশন চালু আছে। আপনার বন্ধু বা ওয়েটারের কাছ থেকে ৬-অক্ষরের জয়েন কোডটি দিন।",
      enterCodePlaceholder: "৬-অক্ষরের জয়েন কোড",
      joinTableBtn: "যোগ দিন",
      invalidCode: "ভুল জয়েন কোড। ওয়েটার বা বন্ধুর কাছে কোডটি জেনে নিন।",
      shareLink: "টেবিল লিংক শেয়ার",
      copiedLink: "লিংক কপি হয়েছে!",
      serviceSteps: {
        seated: "বসেছেন",
        ordered: "অর্ডার",
        preparing: "রান্না হচ্ছে",
        served: "পরিবেশিত",
        settled: "পরিশোধিত",
      },
      menuTab: "মেনু",
      ordersBillTab: "অর্ডার ও বিল",
      allCategories: "সব",
      soldOut86: "স্টক শেষ",
      addToCart: "যোগ করুন",
      groupCartTitle: "শেয়ার্ড টেবিল কার্ট",
      seatLabel: "আসন",
      guestNamePlaceholder: "আপনার নাম",
      holdMainsLabel: "মেইন/ডেজার্ট হোল্ড রাখুন (পরে ফায়ার)",
      holdMainsHint: "স্টার্টার আগে আসবে; আপনি বা ওয়েটার বললে মেইন ডিশ রান্না হবে।",
      placeOrder: "অর্ডার দিন",
      callWaiter: "ওয়েটার ডাকুন",
      waiterCalled: "ওয়েটারকে জানানো হয়েছে",
      viewBill: "অর্ডার ও বিল",
      splitModeLabel: "বিল ভাগ করুন",
      splitModes: {
        full: "সম্পূর্ণ বিল",
        equal: "সমান ভাগ",
        by_item: "আইটেম অনুযায়ী",
      },
      payMethodLabel: "পেমেন্ট মাধ্যম",
      requestBillBtn: "বিল চান",
      billConfirmed: "পেমেন্ট নিশ্চিত হয়েছে",
      cancelItem: "বাতিল",
      subtotal: "সাবটোটাল",
      vat: "ভ্যাট",
      serviceCharge: "সার্ভিস চার্জ",
      total: "সর্বমোট",
      paidSoFar: "পরিশোধিত",
      remainingDue: "বাকি আছে",
      searchPlaceholder: "খাবার খুঁজুন...",
      vegOnly: "শুধু ভেজ",
      nutFree: "বাদাম মুক্ত",
      chefsDeal: "শেফ স্পেশাল",
      liveKitchenStatus: "লাইভ কিচেন স্ট্যাটাস",
      estWait: "সম্ভাব্য সময়",
      guestWifi: "গেস্ট ওয়াই-ফাই",
      copyPassword: "পাসওয়ার্ড কপি",
      copiedPassword: "কপি হয়েছে",
      viewReceipt: "রসিদ দেখুন",
      rateExperience: "আপনার অভিজ্ঞতা রেট করুন",
      reviewThanks: "আপনার মতামতের জন্য ধন্যবাদ!",
      reviewRecovery: "তাৎক্ষণিক সহায়তার জন্য ফ্লোর ম্যানেজারকে জানানো হয়েছে।",
      sessionRotatedTitle: "টেবিল সেশন আপডেট হয়েছে",
      sessionRotatedDesc: "নিরাপত্তার জন্য এই টেবিলের সেশন কোড পরিবর্তন করা হয়েছে। নতুন জয়েন কোড দিন।",
      rescanQr: "নতুন কোড দিন",
      tabMenu: "মেনু",
      tabCart: "কার্ট",
      tabStatus: "অবস্থা",
      tabHelp: "সহায়তা",
      tabBill: "বিল",
    },
    kitchen: {
      title: "কিচেন ও বার ডিসপ্লে",
      subtitle: "লাইভ রান্নার অর্ডার, অপেক্ষমান মেইন ডিশ, মোট রান্নার তালিকা ও স্টক শেষ সিঙ্ক।",
      stationAll: "সব স্টেশন (মাস্টার)",
      stationGrill: "গ্রিল / মেইন",
      stationFry: "ফ্রাই / তন্দুর",
      stationBar: "বার / পানীয়",
      heldCoursesTitle: "অপেক্ষায় আছে (ওয়েটারের সিগন্যালের জন্য)",
      fireCourseBtn: "এখনই রান্না করুন",
      allDayBatchTitle: "মোট রান্নার তালিকা",
      recallBtn: "সম্পন্ন অর্ডার",
      recallDialogTitle: "সম্প্রতি সম্পন্ন অর্ডার",
      recallOrderBtn: "স্ক্রিনে ফিরিয়ে আনুন",
      closeBtn: "বন্ধ করুন",
      emptyQueue: "এই স্টেশনে কোনো সক্রিয় অর্ডার নেই।",
      bumpItem: "রেডি / সম্পন্ন",
      undoBump: "আগের অবস্থায় ফিরান",
      refire: "পুনরায় তৈরি করুন",
      mark86: "স্টক শেষ",
      unmark86: "পুনরায় চালু",
      startPrep: "রান্না শুরু",
      markReady: "রেডি / সম্পন্ন",
    },
    admin: {
      title: "অপারেটর ও অডিট কনসোল",
      tabs: {
        overview: "ওভারভিউ ও জেড-রিপোর্ট",
        menu: "মেনু, বিওএম ও ৮৬",
        analytics: "ডে-পার্ট ও ম্যাট্রিক্স",
        staff: "স্টাফ ও পিন",
        settings: "সেটিংস ও অডিট",
      },
      addDishTitle: "নতুন মেনু আইটেম যোগ করুন",
      dishName: "খাবারের নাম",
      category: "ক্যাটাগরি",
      priceBdt: "মূল্য (টাকা)",
      costBdt: "খরচ (টাকা)",
      prepMin: "সময় (মিনিট)",
      station: "স্টেশন",
      addDishBtn: "আইটেম যোগ করুন",
      deleteBtn: "মুছুন",
      ingredientsTitle: "উপকরণ ও অটো-৮৬",
      restockPlus10: "+১০ রিস্টক",
      bomTitle: "রেসিপি বিওএম লিংক",
      daypartsTitle: "ডে-পার্ট সময়সূচী",
      menuEngineeringTitle: "মেনু ইঞ্জিনিয়ারিং ম্যাট্রিক্স",
      staffPinsTitle: "স্টাফ তালিকা ও শিফট পিন",
      settingsTitle: "ভ্যাট, সার্ভিস চার্জ ও অফলাইন SnF",
      snfEnabled: "অফলাইন স্টোর-অ্যান্ড-ফরোয়ার্ড কিউ",
      snfFloorLimit: "সর্বোচ্চ অফলাইন পিওএস সীমা (টাকা)",
      saveSettings: "সেটিংস সংরক্ষণ",
      zReportBtn: "জেড-রিপোর্ট তৈরি করুন",
      auditLogTitle: "অপরিবর্তনীয় অডিট লগ",
    },
  },
};
