import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import moment from "moment";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../services/firebase";
import { LOCATIONS, DEFAULT_ITEM_PRICES } from "../config/locations";
import { useAuth } from "./AuthContext";

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const { userDetails, userRole } = useAuth();

  // Extract location from URL if available
  const queryParams = new URLSearchParams(routerLocation.search);
  const locationParam = queryParams.get("location");

  const [selectedLocation, setLocationState] = useState(
    locationParam || LOCATIONS.OLD_HOUSE
  );

  const [selectedDate, setSelectedDate] = useState(
    moment().format("YYYY-MM-DD")
  );

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [activeTables, setActiveTables] = useState([]);
  const [inventoryPrices, setInventoryPrices] = useState(DEFAULT_ITEM_PRICES);

  // Clear active tables immediately when location or date changes to prevent cross-date/cross-location bleeding
  useEffect(() => {
    setActiveTables([]);
  }, [selectedLocation, selectedDate]);

  // Online/Offline detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Sync state if user is restricted to a location
  useEffect(() => {
    if (userRole === "restricted" && userDetails?.location) {
      if (selectedLocation !== userDetails.location) {
        setLocationState(userDetails.location);
        updateUrlLocation(userDetails.location);
      }
    }
  }, [userRole, userDetails]);

  // Keep state in sync with URL if URL changes
  useEffect(() => {
    const locInUrl = queryParams.get("location");
    if (locInUrl && locInUrl !== selectedLocation) {
      if (locInUrl === LOCATIONS.OLD_HOUSE || locInUrl === LOCATIONS.NEW_HOUSE) {
        setLocationState(locInUrl);
      }
    }
  }, [routerLocation.search]);

  const updateUrlLocation = (newLoc) => {
    const params = new URLSearchParams(routerLocation.search);
    params.set("location", newLoc);
    navigate({
      pathname: routerLocation.pathname,
      search: `?${params.toString()}`,
    }, { replace: true });
  };

  const setSelectedLocation = (loc) => {
    setLocationState(loc);
    updateUrlLocation(loc);
  };

  // Real-time dynamic inventory prices for selected location
  useEffect(() => {
    const docId = selectedLocation === LOCATIONS.OLD_HOUSE ? "oldHouseStock" : "newHouseStock";
    const unsubscribe = onSnapshot(
      doc(db, "inventory", docId),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().data) {
          const inv = docSnap.data().data;
          const prices = {};
          Object.entries(inv).forEach(([item, val]) => {
            prices[item] = val.price || DEFAULT_ITEM_PRICES[item] || 0;
          });
          setInventoryPrices(prices);
        } else {
          setInventoryPrices(DEFAULT_ITEM_PRICES);
        }
      },
      (error) => {
        console.error("Error fetching inventory prices:", error);
        setInventoryPrices(DEFAULT_ITEM_PRICES);
      }
    );

    return () => unsubscribe();
  }, [selectedLocation]);

  return (
    <AppContext.Provider
      value={{
        selectedLocation,
        setSelectedLocation,
        selectedDate,
        setSelectedDate,
        isOnline,
        activeTables,
        setActiveTables,
        inventoryPrices,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};

