const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

// This function listens for new documents in the "student_alerts" collection
exports.sendStudentAlertPush = functions.firestore
  .document("student_alerts/{alertId}")
  .onCreate(async (snap, context) => {
    const newAlert = snap.data();

    // Create the push notification payload
    const payload = {
      notification: {
        title: "Campus Shuttle Alert 🚌",
        body: newAlert.message,
      },
    };

    // Send the notification to all students subscribed to the "all_students" topic
    try {
      const response = await admin.messaging().sendToTopic("all_students", payload);
      console.log("Successfully sent push notification:", response);
    } catch (error) {
      console.error("Error sending push notification:", error);
    }
  });