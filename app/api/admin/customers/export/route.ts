import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import * as XLSX from 'xlsx'

export async function GET() {
  try {
    const customers = await prisma.user.findMany({
      where: { role: 'CLIENT' },
      include: {
        orders: {
          select: {
            total: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    const rows = customers.map(c => {
      const totalOrders = c.orders.length
      const totalSpent = c.orders.reduce((sum, o) => sum + Number(o.total), 0)
      const lastOrder = c.orders.length > 0
        ? new Date(Math.max(...c.orders.map(o => new Date(o.createdAt).getTime())))
        : null

      return {
        'First Name': c.firstName,
        'Last Name': c.lastName,
        'Email': c.email || '',
        'Phone': c.phone || '',
        'Address': c.address || '',
        'Region': c.region || '',
        'Type': c.isStudent ? (c.studentVerified ? 'Student (Verified)' : 'Student (Pending)') : 'Professional',
        'Faculty': c.faculty || '',
        'Status': c.isActive ? 'Active' : 'Inactive',
        'Verified': c.isVerified ? 'Yes' : 'No',
        'Total Orders': totalOrders,
        'Total Spent (TND)': totalSpent.toFixed(2),
        'Last Order Date': lastOrder ? lastOrder.toLocaleDateString('en-US') : '',
        'Registered At': new Date(c.createdAt).toLocaleDateString('en-US'),
      }
    })

    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(rows)

    // Column widths
    worksheet['!cols'] = [
      { wch: 14 }, { wch: 14 }, { wch: 28 }, { wch: 14 }, { wch: 28 },
      { wch: 14 }, { wch: 20 }, { wch: 24 }, { wch: 10 }, { wch: 10 },
      { wch: 13 }, { wch: 18 }, { wch: 16 }, { wch: 14 },
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Customers')

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="customers-export-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    })
  } catch (error) {
    console.error('Error exporting customers:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
