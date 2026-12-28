package vn.hoicon.sentinel.work

import org.junit.Assert.assertEquals
import org.junit.Test
import vn.hoicon.sentinel.sensing.SensorPermission

class GuardCheckTest {
    private val all = SensorPermission.entries.toSet()

    @Test
    fun onlyACorePermissionThatWasOnCountsAsLost() {
        val before = all.map { it.name }.toSet()
        assertEquals(setOf(SensorPermission.USAGE_ACCESS), GuardCheck.lost(before, all - SensorPermission.USAGE_ACCESS))
        assertEquals(emptySet<SensorPermission>(), GuardCheck.lost(before, all - SensorPermission.BATTERY_UNRESTRICTED))
        assertEquals(emptySet<SensorPermission>(), GuardCheck.lost(emptySet(), emptySet()))
    }
}
