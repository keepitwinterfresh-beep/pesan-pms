export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Profile</h3>
        <p className="text-sm text-muted-foreground">
          View and update your profile information.
        </p>
      </div>
      <div className="rounded-xl border p-6">
        <h4 className="text-base font-medium">Profile information unavailable</h4>
        <p className="mt-2 text-sm text-muted-foreground">
          Account profile details are not connected yet.
        </p>
      </div>
    </div>
  )
}
