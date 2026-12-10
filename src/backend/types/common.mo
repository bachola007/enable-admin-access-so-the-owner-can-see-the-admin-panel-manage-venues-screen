module {
  // Push subscription stored per principal. `status` is a Text lifecycle marker
  // ("active" | "inactive" | "expired") kept as Text so the OQL auto-derivation
  // over pushSubscriptions stays all-primitive. `createdAt` is Time.now() ns.
  public type PushSubscription = {
    endpoint : Text;
    auth : Text;
    p256dh : Text;
    status : Text;
    createdAt : Int;
  };
};
