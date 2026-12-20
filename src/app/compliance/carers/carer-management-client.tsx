"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Calendar, AlertTriangle, CheckCircle, Download, Mail, ArrowLeft, Home, MapPin, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import jsPDF from 'jspdf';
import { latestTraining } from '@/lib/carer-training';
import { formatVicDate, vicIsoDate } from '@/lib/vic-date';

interface CarerManagementClientProps {
  carers: any[];
}

export default function CarerManagementClient({ carers }: CarerManagementClientProps) {
  const getDaysUntilExpiry = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return null;
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getExpiryStatus = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return 'no-license';
    const daysUntil = getDaysUntilExpiry(expiryDate);
    if (daysUntil === null) return 'no-license';
    if (daysUntil < 0) return 'expired';
    if (daysUntil <= 30) return 'expiring-soon';
    return 'valid';
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    let yPosition = 20;
    
    // Header
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Carer Authorisations & Training Report', pageWidth / 2, yPosition, { align: 'center' });
    
    yPosition += 15;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${formatVicDate()}`, pageWidth / 2, yPosition, { align: 'center' });
    
    yPosition += 20;
    
    // Statistics
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Summary Statistics', margin, yPosition);
    
    yPosition += 10;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    const totalCarers = carers.length;
    const validLicences = carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'valid').length;
    const expiringSoon = carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expiring-soon').length;
    const expired = carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expired').length;
    const noLicense = carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'no-license' && !c.atShelterAddress).length;
    
    doc.text(`Total Active Carers: ${totalCarers}`, margin + 10, yPosition);
    yPosition += 7;
    doc.text(`Valid Authorisations: ${validLicences}`, margin + 10, yPosition);
    yPosition += 7;
    doc.text(`Expiring Soon (within 30 days): ${expiringSoon}`, margin + 10, yPosition);
    yPosition += 7;
    doc.text(`Expired Authorisations: ${expired}`, margin + 10, yPosition);
    yPosition += 7;
    doc.text(`No Authorisation Recorded: ${noLicense}`, margin + 10, yPosition);
    
    yPosition += 15;
    
    // Expiring Soon Section
    if (expiringSoon > 0) {
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Authorisations Expiring Soon', margin, yPosition);
      
      yPosition += 10;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      
      carers
        .filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expiring-soon')
        .forEach((carer: any) => {
          if (yPosition > 250) {
            doc.addPage();
            yPosition = 20;
          }
          
          const daysRemaining = getDaysUntilExpiry(carer.licenseExpiry);
          doc.text(`• ${carer.name || carer.fullName} - Authorisation #${carer.licenseNumber || 'N/A'} - ${daysRemaining} days remaining`, margin + 10, yPosition);
          yPosition += 6;
        });
      
      yPosition += 10;
    }
    
    // Expired Licences Section
    if (expired > 0) {
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Expired Authorisations (Immediate Action Required)', margin, yPosition);
      
      yPosition += 10;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      
      carers
        .filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expired')
        .forEach((carer: any) => {
          if (yPosition > 250) {
            doc.addPage();
            yPosition = 20;
          }
          
          const daysOverdue = Math.abs(getDaysUntilExpiry(carer.licenseExpiry) || 0);
          doc.text(`• ${carer.name || carer.fullName} - Authorisation #${carer.licenseNumber || 'N/A'} - ${daysOverdue} days overdue`, margin + 10, yPosition);
          yPosition += 6;
        });
      
      yPosition += 10;
    }
    
    // Carer Details Table
    doc.addPage();
    yPosition = 20;
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Carer Details', margin, yPosition);
    
    yPosition += 10;
    doc.setFontSize(8);
    
    // Table headers
    const headers = ['Name', 'Authorisation #', 'Expiry', 'Status', 'Specialties'];
    const colWidths = [40, 30, 25, 25, 50];
    let xPos = margin;
    
    doc.setFont('helvetica', 'bold');
    headers.forEach((header, index) => {
      doc.text(header, xPos, yPosition);
      xPos += colWidths[index];
    });
    
    yPosition += 5;
    doc.setFont('helvetica', 'normal');
    
    // Table data
    carers.forEach((carer: any) => {
      if (yPosition > 270) {
        doc.addPage();
        yPosition = 20;
        
        // Repeat headers
        xPos = margin;
        doc.setFont('helvetica', 'bold');
        headers.forEach((header, index) => {
          doc.text(header, xPos, yPosition);
          xPos += colWidths[index];
        });
        yPosition += 5;
        doc.setFont('helvetica', 'normal');
      }
      
      xPos = margin;
      const status = getExpiryStatus(carer.licenseExpiry);
      
      doc.text(carer.name || carer.fullName || 'Unknown', xPos, yPosition);
      xPos += colWidths[0];
      doc.text(carer.licenseNumber || carer.licenceNumber || 'N/A', xPos, yPosition);
      xPos += colWidths[1];
      doc.text(carer.licenseExpiry || 'Not recorded', xPos, yPosition);
      xPos += colWidths[2];
      doc.text(
        status === 'valid' ? 'Valid' :
        status === 'expiring-soon' ? 'Expiring' :
        status === 'expired' ? 'Expired' :
        carer.atShelterAddress ? 'At shelter' : 'Not recorded',
        xPos, yPosition
      );
      xPos += colWidths[3];
      const specialties = carer.specialties || [];
      doc.text(specialties.length > 0 ? specialties.slice(0, 2).join(', ') : 'None', xPos, yPosition);
      
      yPosition += 5;
    });
    
    // Footer
    doc.addPage();
    yPosition = 20;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.text('This report was generated automatically by WildTrack360 Compliance System.', margin, yPosition);
    yPosition += 7;
    doc.text('For questions or concerns, please contact your compliance coordinator.', margin, yPosition);
    yPosition += 14;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Compliance Requirements:', margin, yPosition);
    yPosition += 7;
    doc.setFont('helvetica', 'normal');
    doc.text('• All carers must hold a current DEECA authorisation', margin, yPosition);
    yPosition += 5;
    doc.text('• Authorisations must be renewed before expiry date', margin, yPosition);
    yPosition += 5;
    doc.text('• Carers with expired authorisations must not handle wildlife', margin, yPosition);
    yPosition += 5;
    doc.text('• Species-specific training is required for specialisations', margin, yPosition);
    
    // Save the PDF
    doc.save(`carer-authorisations-${vicIsoDate()}.pdf`);
  };

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-6">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link href="/compliance">
            <Button variant="outline" size="icon" className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="icon" className="shrink-0">
              <Home className="h-4 w-4" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold">Carer Authorisations & Training</h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Authorisations and training records for each carer
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/compliance/carers/map">
            <Button variant="outline" size="sm" className="sm:h-9 sm:px-4">
              <MapPin className="h-4 w-4 mr-2" />
              Map View
            </Button>
          </Link>
          <Button variant="outline" size="sm" className="sm:h-9 sm:px-4" onClick={handleExportPDF}>
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
          <Link href="/compliance/carers/contact-report">
            <Button variant="outline" size="sm" className="sm:h-9 sm:px-4">
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Contact Report
            </Button>
          </Link>
          <Link href="/compliance/carers/training">
            <Button variant="outline" size="sm" className="sm:h-9 sm:px-4">
              <Calendar className="h-4 w-4 mr-2" />
              Training Certificates
            </Button>
          </Link>
          <span className="text-xs sm:text-sm text-muted-foreground">
            Add carers via Admin &gt; Manage Users
          </span>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{carers.length}</div>
            <div className="text-sm text-muted-foreground">Active Carers</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">
              {carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'valid').length}
            </div>
            <div className="text-sm text-muted-foreground">Valid Authorisations</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-orange-600">
              {carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expiring-soon').length}
            </div>
            <div className="text-sm text-muted-foreground">Expiring Soon</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-red-600">
              {carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expired').length}
            </div>
            <div className="text-sm text-muted-foreground">Expired</div>
          </CardContent>
        </Card>
      </div>

      {/* Carers Table */}
      <Card>
        <CardHeader>
          <CardTitle>Carer Management</CardTitle>
          <CardDescription>
            Authorisation and training history for each carer
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Authorisation Number</TableHead>
                <TableHead>Authorisation Expiry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Specialties</TableHead>
                <TableHead>Training Courses</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {carers.map((carer: any) => {
                const expiryStatus = getExpiryStatus(carer.licenseExpiry);
                const daysUntil = getDaysUntilExpiry(carer.licenseExpiry);
                
                return (
                  <TableRow key={carer.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{carer.fullName || carer.name}</div>
                        <div className="text-sm text-muted-foreground">{carer.email}</div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {carer.licenceNumber || carer.licenseNumber}
                    </TableCell>
                    <TableCell>
                      <div>
                        <div>{(() => {
                          if (!carer.licenseExpiry) return carer.atShelterAddress ? '—' : 'None recorded';
                          const d = new Date(carer.licenseExpiry);
                          if (isNaN(d.getTime())) return 'None recorded';
                          return new Intl.DateTimeFormat(undefined, { timeZone: 'Australia/Melbourne', year: 'numeric', month: 'short', day: 'numeric' }).format(d);
                        })()}</div>
                        {expiryStatus !== 'valid' && expiryStatus !== 'no-license' && daysUntil !== null && (
                          <div className="text-sm text-muted-foreground">
                            {expiryStatus === 'expired' 
                              ? `${Math.abs(daysUntil)} days overdue`
                              : `${daysUntil} days remaining`
                            }
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {expiryStatus === 'no-license' ? (
                        <Badge variant="outline" className="text-xs">
                          {carer.atShelterAddress ? 'Lives at shelter address' : 'Not recorded'}
                        </Badge>
                      ) : expiryStatus === 'valid' ? (
                        <Badge variant="secondary" className="text-xs">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Valid
                        </Badge>
                      ) : expiryStatus === 'expiring-soon' ? (
                        <Badge variant="outline" className="text-xs text-orange-600">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Expiring Soon
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-xs">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Expired
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {carer.specialties && carer.specialties.length > 0 ? (
                          <>
                            {carer.specialties.slice(0, 2).map((specialty: any, index: any) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {specialty}
                              </Badge>
                            ))}
                            {carer.specialties.length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{carer.specialties.length - 2} more
                              </Badge>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground text-xs">No specialties</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>{carer.trainings?.length || 0} courses</div>
                        {carer.trainings && carer.trainings.length > 0 && (
                          <div className="text-muted-foreground">
                            Latest: {latestTraining(carer.trainings)?.courseName || 'Unknown'}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Link href={`/compliance/carers/${carer.id}`}>
                          <Button variant="outline" size="sm">
                            View
                          </Button>
                        </Link>
                        {expiryStatus === 'expiring-soon' && (
                          <Button variant="outline" size="sm">
                            <Mail className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Alerts for Expiring Authorisations */}
      {carers.filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expiring-soon').length > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <AlertTriangle className="h-5 w-5" />
              Authorisations Expiring Soon
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {carers
                .filter((c: any) => getExpiryStatus(c.licenseExpiry) === 'expiring-soon')
                .map((carer: any) => (
                  <div key={carer.id} className="flex items-center justify-between p-2 bg-white rounded">
                    <div>
                      <span className="font-medium">{carer.fullName || carer.name}</span>
                      <span className="text-muted-foreground ml-2">
                        expires {(() => {
                          if (!carer.licenseExpiry) return '?';
                          const d = new Date(carer.licenseExpiry);
                          if (isNaN(d.getTime())) return '?';
                          return new Intl.DateTimeFormat(undefined, { timeZone: 'Australia/Melbourne', year: 'numeric', month: 'short', day: 'numeric' }).format(d);
                        })()} ({getDaysUntilExpiry(carer.licenseExpiry)} days)
                      </span>
                    </div>
                    <Button variant="outline" size="sm">
                      <Mail className="h-4 w-4 mr-2" />
                      Send Reminder
                    </Button>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Compliance Requirements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Authorisation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2">Authorisation Requirements</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Valid shelter or foster carer authorisation issued by DEECA under s28A of the Wildlife Act 1975</li>
                <li>• Renew before it expires</li>
                <li>• Keep a record of renewals</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Species not covered (Condition 1)</h4>
              <div className="text-sm text-muted-foreground">
                <p>
                  Whales, dolphins, seals, marine turtles, platypus, fish, deer, non-indigenous
                  quail, pheasants and partridges.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Continuing Professional Development
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2">Training Requirements</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Foundation course completion required</li>
                <li>• Species-specific training for specialisations</li>
                <li>• Annual refresher training recommended</li>
                <li>• Record of all training certificates</li>
                <li>• Training expiry tracking</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Training Providers</h4>
              <div className="text-sm text-muted-foreground">
                <p><strong>Approved Providers:</strong></p>
                <ul className="mt-1 space-y-1">
                  <li>• ACT Wildlife</li>
                  <li>• Wildlife Health Australia</li>
                  <li>• Australian Koala Foundation</li>
                  <li>• BirdLife Australia</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
