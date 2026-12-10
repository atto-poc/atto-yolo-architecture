/* Full-width scalar ABI; independent bounded dot-product oracle. */
#include <stdint.h>
#include <stdio.h>
#if KERNEL < 0 || KERNEL > 2 || MUTANT < 0 || MUTANT > 1
#error Invalid qualification profile
#endif
extern int32_t oreslang_scalar_entry(int64_t, int64_t, int64_t, int64_t, int64_t *);
static int64_t expected(const int64_t p[4], int mutated) {
    const int64_t wa[4] = {1, 2, 3, 4}, wb[4] = {1, -1, 1, -1};
    int64_t a = 0, b = 4;
    for (unsigned j = 0; j < 4; j++) {
        a += p[j] * wa[j];
        b += p[j] * wb[j];
    }
    if (KERNEL == 0) return a + (mutated ? p[2] - p[3] : 0);
    if (KERNEL == 1) return b + (mutated ? 2 * p[1] : 0);
    return (mutated ? 8 : 9) * a + b;
}
int main(void) {
    unsigned different = 0;
    for (unsigned n = 0; n < 81; n++) {
        unsigned q = n;
        int64_t p[4], out = INT64_MIN;
        for (unsigned j = 0; j < 4; j++) { p[j] = q % 3; q /= 3; }
        const int64_t want = expected(p, MUTANT);
        const int32_t status = oreslang_scalar_entry(p[0], p[1], p[2], p[3], &out);
        if (status != 0 || out != want) {
            fprintf(stderr, "case %u: status or complete i64 value mismatch\n", n);
            return 1;
        }
        different += want != expected(p, 0);
    }
    const unsigned witnesses[3] = {54, 54, 80};
    if (different != (MUTANT ? witnesses[KERNEL] : 0)) return 1;
    printf("YOLO_SCALAR_PASS kernel=%d mutant=%d cases=81 differences=%u\n", KERNEL, MUTANT, different);
    return 0;
}
