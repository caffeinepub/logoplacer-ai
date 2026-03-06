import Time "mo:core/Time";
import Prim "mo:prim";
import Runtime "mo:core/Runtime";
import AccessControl "./authorization/access-control";
import Storage "./blob-storage/Storage";

actor {
  let _accessControlState : AccessControl.AccessControlState = AccessControl.initState();

  public shared ({ caller }) func _initializeAccessControlWithSecret(userSecret : Text) : async () {
    switch (Prim.envVar<system>("CAFFEINE_ADMIN_TOKEN")) {
      case (null) { Runtime.trap("CAFFEINE_ADMIN_TOKEN environment variable is not set") };
      case (?adminToken) { AccessControl.initialize(_accessControlState, caller, adminToken, userSecret) };
    };
  };

  public query ({ caller }) func getCallerUserRole() : async AccessControl.UserRole {
    AccessControl.getUserRole(_accessControlState, caller);
  };

  public shared ({ caller }) func assignCallerUserRole(user : Principal, role : AccessControl.UserRole) : async () {
    AccessControl.assignRole(_accessControlState, caller, user, role);
  };

  public query ({ caller }) func isCallerAdmin() : async Bool {
    AccessControl.isAdmin(_accessControlState, caller);
  };

  transient let _caffeineStorageState : Storage.State = Storage.new();

  type _CaffeineStorageRefillInformation = { proposed_top_up_amount : ?Nat };
  type _CaffeineStorageRefillResult = { success : ?Bool; topped_up_amount : ?Nat };
  type _CaffeineStorageCreateCertificateResult = { method : Text; blob_hash : Text };

  public shared ({ caller }) func _caffeineStorageRefillCashier(refillInformation : ?_CaffeineStorageRefillInformation) : async _CaffeineStorageRefillResult {
    let cashier = await Storage.getCashierPrincipal();
    if (cashier != caller) { Runtime.trap("Unauthorized access") };
    await Storage.refillCashier(_caffeineStorageState, cashier, refillInformation);
  };

  public shared (_) func _caffeineStorageUpdateGatewayPrincipals() : async () {
    await Storage.updateGatewayPrincipals(_caffeineStorageState);
  };

  public query (_) func _caffeineStorageBlobIsLive(hash : Blob) : async Bool {
    Prim.isStorageBlobLive(hash);
  };

  public query ({ caller }) func _caffeineStorageBlobsToDelete() : async [Blob] {
    if (not Storage.isAuthorized(_caffeineStorageState, caller)) { Runtime.trap("Unauthorized access") };
    let deadBlobs = Prim.getDeadBlobs();
    switch (deadBlobs) {
      case (null) { [] };
      case (?deadBlobs) { deadBlobs.sliceToArray(0, 10000) };
    };
  };

  public shared ({ caller }) func _caffeineStorageConfirmBlobDeletion(blobs : [Blob]) : async () {
    if (not Storage.isAuthorized(_caffeineStorageState, caller)) { Runtime.trap("Unauthorized access") };
    Prim.pruneConfirmedDeadBlobs(blobs);
    type GC = actor { __motoko_gc_trigger : () -> async () };
    let myGC = actor (debug_show (Prim.getSelfPrincipal<system>())) : GC;
    await myGC.__motoko_gc_trigger();
  };

  public shared (_) func _caffeineStorageCreateCertificate(blobHash : Text) : async _CaffeineStorageCreateCertificateResult {
    { method = "upload"; blob_hash = blobHash };
  };

  type PlacementRegion = { x : Float; y : Float; w : Float; h : Float; name : Text };
  type PlacementPref = { x : Float; y : Float; w : Float; h : Float };
  type GalleryItem = { id : Nat; filename : Text; ts : Int };

  var logo : Text = "";
  var regions : [PlacementRegion] = [];
  var pref : ?PlacementPref = null;
  var gallery : [GalleryItem] = [];
  var nextId : Nat = 1;

  public func setLogo(data : Text) : async () { logo := data };
  public query func getLogo() : async Text { logo };

  public func addRegion(x : Float, y : Float, w : Float, h : Float, name : Text) : async () {
    regions := regions.concat([{ x; y; w; h; name }]);
  };
  public query func getRegions() : async [PlacementRegion] { regions };
  public func clearRegions() : async () { regions := [] };

  public func savePref(x : Float, y : Float, w : Float, h : Float) : async () {
    pref := ?{ x; y; w; h };
  };
  public query func getPref() : async ?PlacementPref { pref };

  public func computeAndSavePref() : async ?PlacementPref {
    let count = regions.size();
    if (count == 0) { return null };
    var sumX : Float = 0;
    var sumY : Float = 0;
    var sumW : Float = 0;
    var sumH : Float = 0;
    for (r in regions.vals()) {
      sumX += r.x;
      sumY += r.y;
      sumW += r.w;
      sumH += r.h;
    };
    let n : Float = count.toFloat();
    let computed : PlacementPref = { x = sumX / n; y = sumY / n; w = sumW / n; h = sumH / n };
    pref := ?computed;
    ?computed;
  };

  public func addGalleryItem(filename : Text) : async Nat {
    let id = nextId;
    nextId += 1;
    gallery := gallery.concat([{ id; filename; ts = Time.now() }]);
    id;
  };
  public query func getGallery() : async [GalleryItem] { gallery };
  public func deleteGalleryItem(itemId : Nat) : async () {
    gallery := gallery.filter(func(item : GalleryItem) : Bool { item.id != itemId });
  };
  public func clearGallery() : async () { gallery := [] };
};
