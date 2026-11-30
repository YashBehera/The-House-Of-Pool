import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";
import { toast } from "react-toastify";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userDetails, setUserDetails] = useState(null);
  const [userRole, setUserRole] = useState(null); // "admin" | "restricted" | "unknown" | null
  const [isActionAuthenticated, setIsActionAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  
  // Admin password gate modal state
  const [isAdminPasswordModalOpen, setIsAdminPasswordModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [adminActionTitle, setAdminActionTitle] = useState("Admin Password Required");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        try {
          const docRef = doc(db, "Users", currentUser.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            const userData = docSnap.data();
            setUserDetails({ ...userData, uid: currentUser.uid });
            const role = userData.role || (currentUser.email === "hop@gmail.com" ? "admin" : "unknown");
            setUserRole(role);
            setIsActionAuthenticated(role === "admin");
          } else {
            const email = currentUser.email;
            let role = "unknown";
            let assignedLocation = null;

            if (email === "hop@gmail.com") {
              role = "admin";
            } else if (email === "oldhop@gmail.com") {
              role = "restricted";
              assignedLocation = "Old House Of Pool";
            } else if (email === "newhop@gmail.com") {
              role = "restricted";
              assignedLocation = "New House Of Pool";
            }

            const fallbackDetails = {
              email,
              firstName: currentUser.displayName || email.split("@")[0],
              lastName: "",
              role,
              location: assignedLocation,
              uid: currentUser.uid,
              photo: currentUser.photoURL || null,
            };

            setUserDetails(fallbackDetails);
            setUserRole(role);
            setIsActionAuthenticated(role === "admin");
          }
        } catch (error) {
          console.error("Error fetching user data from Firestore:", error);
          const email = currentUser.email;
          const role = email === "hop@gmail.com" ? "admin" : "unknown";
          setUserDetails({
            email,
            firstName: currentUser.displayName || "User",
            role,
            uid: currentUser.uid,
          });
          setUserRole(role);
          setIsActionAuthenticated(role === "admin");
        }
      } else {
        setUser(null);
        setUserDetails(null);
        setUserRole(null);
        setIsActionAuthenticated(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const getFriendlyAuthError = (error) => {
    switch (error?.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Invalid email or password. Please verify your credentials or register.";
      case "auth/invalid-email":
        return "Please enter a valid email address.";
      case "auth/too-many-requests":
        return "Access temporarily blocked due to repeated failed logins. Please try again later or reset password.";
      case "auth/user-disabled":
        return "This account has been disabled. Please contact your administrator.";
      case "auth/email-already-in-use":
        return "An account with this email address already exists. Please sign in instead.";
      case "auth/weak-password":
        return "Password is too weak. Please choose at least 6 characters.";
      default:
        return error?.message || "Authentication failed. Please try again.";
    }
  };

  const login = async (email, password) => {
    try {
      const trimmedEmail = (email || "").trim();
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      toast.success("User logged in successfully!", { position: "top-center" });
      setIsAuthModalOpen(false);
      return userCredential.user;
    } catch (error) {
      const msg = getFriendlyAuthError(error);
      toast.error(msg, { position: "bottom-center" });
      throw error;
    }
  };

  const register = async ({ email, password, firstName, lastName }) => {
    try {
      const trimmedEmail = (email || "").trim();
      const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      const newUser = userCredential.user;
      
      const role = trimmedEmail === "hop@gmail.com" ? "admin" : "unknown";
      const profile = {
        email: newUser.email,
        firstName: firstName || "",
        lastName: lastName || "",
        role,
        photo: "",
      };

      await setDoc(doc(db, "Users", newUser.uid), profile);
      toast.success("User registered successfully!", { position: "top-center" });
      setIsAuthModalOpen(false);
      return newUser;
    } catch (error) {
      const msg = getFriendlyAuthError(error);
      toast.error(msg, { position: "bottom-center" });
      throw error;
    }
  };

  const resetPassword = async (email) => {
    try {
      const trimmedEmail = (email || "").trim();
      if (!trimmedEmail) {
        toast.warn("Please enter your email address to reset password", { position: "top-center" });
        return;
      }
      await sendPasswordResetEmail(auth, trimmedEmail);
      toast.success(`Password reset link sent to ${trimmedEmail}`, { position: "top-center" });
    } catch (error) {
      const msg = getFriendlyAuthError(error);
      toast.error(msg, { position: "bottom-center" });
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setUserDetails(null);
      setUserRole(null);
      setIsActionAuthenticated(false);
      toast.info("Signed out successfully", { position: "top-center" });
    } catch (error) {
      toast.error(error.message || "Failed to sign out", { position: "bottom-center" });
    }
  };

  // Protect an action with Admin Password if user is restricted
  const runWithAdminAuth = (actionCallback, actionName = "Admin Password Required") => {
    if (!user) {
      toast.warn("Please log in to perform this action", { position: "top-center" });
      setIsAuthModalOpen(true);
      return;
    }

    // Admins bypass password check
    if (userRole === "admin" || isActionAuthenticated) {
      actionCallback();
      return;
    }

    // Restricted users need to provide admin password
    setAdminActionTitle(actionName);
    setPendingAction(() => actionCallback);
    setIsAdminPasswordModalOpen(true);
  };

  const verifyAdminPassword = async (inputPassword) => {
    if (!user) return false;

    try {
      const docRef = doc(db, "Users", user.uid);
      const docSnap = await getDoc(docRef);
      let adminPassword = "defaultAdminPassword";

      if (docSnap.exists() && docSnap.data().adminPassword) {
        adminPassword = docSnap.data().adminPassword;
      }

      if (inputPassword === adminPassword) {
        setIsActionAuthenticated(true);
        setIsAdminPasswordModalOpen(false);
        toast.success("Admin authorized", { position: "top-center" });
        if (pendingAction) {
          pendingAction();
          setPendingAction(null);
        }
        return true;
      } else {
        toast.error("Incorrect admin password", { position: "top-center" });
        return false;
      }
    } catch (error) {
      console.error("Error verifying admin password:", error);
      toast.error("Verification failed: " + error.message, { position: "top-center" });
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userDetails,
        userRole,
        isActionAuthenticated,
        loading,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isAdminPasswordModalOpen,
        setIsAdminPasswordModalOpen,
        adminActionTitle,
        login,
        register,
        resetPassword,
        logout,
        runWithAdminAuth,
        verifyAdminPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

